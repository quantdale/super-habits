import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionRingsAt,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeHalfKneelingBase,
  mountHeldEquipment,
  showTurfTrack,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type KbStrongmanGymKind =
  // Kettlebell Hardstyle, Girevoy & Complexes
  | 'kb_tgu_floor'
  | 'kb_tgu_bridge'
  | 'kb_tgu_kneel'
  | 'kb_arm_bar'
  | 'kb_windmill'
  | 'kb_bent_press'
  | 'kb_bottoms_up'
  | 'kb_halo'
  | 'kb_figure_8'
  | 'kb_clean_cycle'
  | 'kb_snatch'
  | 'kb_gorilla_row'
  // Steel Mace & Indian Club Flows
  | 'mace_360'
  | 'mace_flow'
  | 'club_mill'
  // Strongman & Olympic Complexes
  | 'strongman_sandbag_load'
  | 'strongman_overhead'
  | 'strongman_yoke_walk'
  | 'oly_snatch_balance'
  | 'oly_split_jerk'
  | 'oly_high_pull'
  // Gymnastics & Street Workout Skill Tree
  | 'gym_flag_prep'
  | 'gym_candlestick'
  | 'gym_handstand_skill'
  | 'gym_ring_skill'
  | 'gym_parallette_skill';

export type KbStrongmanGymSpec = {
  kind: KbStrongmanGymKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

export function createKbStrongmanGymEvaluator(spec: KbStrongmanGymSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const d = isHold ? 0.85 + sin * 0.05 : depth * rom;
    const drive = 1 - depth;

    // -----------------------------------------------------------------------
    // 1. KETTLEBELL HARDSTYLE, TGU PHASES & GIREVOY COMPLEXES
    // -----------------------------------------------------------------------
    if (kind === 'kb_tgu_floor' || kind === 'kb_tgu_bridge' || kind === 'kb_arm_bar') {
      eq.floorMat.visible = true;
      const lift = wave;
      if (kind === 'kb_arm_bar') {
        const roll = lift * 0.85;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.22, 0.04),
          ribcage: new THREE.Vector3(0, 0.26, -0.34),
          head: new THREE.Vector3(0, 0.28, -0.54),
          torsoForward: new THREE.Vector3(Math.sin(roll), Math.cos(roll), 0).normalize(),
          torsoRight: new THREE.Vector3(-Math.cos(roll), Math.sin(roll), 0).normalize(),
          handL: new THREE.Vector3(0.24, 0.86, -0.28),
          handR: new THREE.Vector3(-0.32, 0.16, -0.54),
          footL: new THREE.Vector3(-0.24 * roll + 0.16, 0.16 + roll * 0.12, 0.68),
          footR: new THREE.Vector3(-0.16, 0.16, 0.82),
          elbowPoleL: new THREE.Vector3(0.55, 0.35, -0.75).normalize(),
          elbowPoleR: new THREE.Vector3(-0.55, 0.35, -0.75).normalize(),
          kneePoleL: new THREE.Vector3(0.4, 0.88, 0.25).normalize(),
          kneePoleR: new THREE.Vector3(-0.15, 0.95, 0.25).normalize(),
        };
        mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
          activeSide: 'L',
          kbMode: 'hang',
        });
        return { pose, phaseIndex, contraction01: 0.72, cycle01 };
      }
      const ribY = kind === 'kb_tgu_bridge' ? 0.56 + lift * 0.14 : 0.24 + lift * 0.38;
      const pelY = kind === 'kb_tgu_bridge' ? 0.26 + lift * 0.32 : 0.2;
      const pose = {
        pelvis: new THREE.Vector3(0, pelY, 0.06),
        ribcage: new THREE.Vector3(0, ribY, -0.32 + lift * 0.12),
        head: new THREE.Vector3(0, ribY + 0.18, -0.44 + lift * 0.14),
        torsoForward: new THREE.Vector3(0.2, 0.82, 0.54).normalize(),
        torsoRight: new THREE.Vector3(-0.96, 0.18, 0.18).normalize(),
        handL: new THREE.Vector3(0.28, ribY + 0.58, -0.18),
        handR: new THREE.Vector3(-0.34, 0.06, -0.34),
        footL: new THREE.Vector3(0.2, 0.04, 0.52),
        footR: new THREE.Vector3(-0.2, 0.16, 0.82 - (kind === 'kb_tgu_bridge' ? lift * 0.4 : 0)),
        elbowPoleL: new THREE.Vector3(0.5, 0.2, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.35, -0.84).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.94, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.92, 0.32).normalize(),
        handPostureR: 'flat' as const,
      };
      mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
        activeSide: 'L',
        kbMode: 'rack',
      });
      return { pose, phaseIndex, contraction01: lift, cycle01 };
    }

    if (kind === 'kb_tgu_kneel' || kind === 'kb_bottoms_up') {
      const isKneel = kind === 'kb_tgu_kneel';
      if (isKneel) eq.floorMat.visible = true;
      const pose = isKneel ? makeHalfKneelingBase(0.04) : makeStandingBase(0.88, 0.02, 0.18);
      const liftY = isKneel ? pose.head.y + 0.34 : pose.ribcage.y + 0.1 + drive * 0.36;
      pose.handL.set(0.32, liftY, pose.ribcage.z + 0.18);
      pose.handR.set(-0.28, pose.pelvis.y + 0.16, 0.14);
      pose.elbowPoleL.set(0.5, -0.65, 0.56).normalize();
      mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
        activeSide: 'L',
        kbMode: 'rack',
      });
      return { pose, phaseIndex, contraction01: 0.78, cycle01 };
    }

    if (kind === 'kb_windmill' || kind === 'kb_bent_press') {
      const bend = d * 0.56;
      const pose = makeStandingBase(0.84 - bend * 0.08, 0.18 + bend * 0.4, 0.32);
      pose.ribcage.set(-bend * 0.34, 1.24 - bend * 0.22, 0.08 + bend * 0.16);
      pose.head.set(-bend * 0.44, 1.42 - bend * 0.26, 0.1 + bend * 0.18);
      pose.torsoForward.set(0.38 * d, -0.35 * d, 0.85).normalize();
      pose.handL.set(0.28 - bend * 0.12, 1.76 - bend * 0.16, 0.12);
      pose.handR.set(-0.32 - bend * 0.14, 0.92 - bend * 0.56, 0.16);
      pose.elbowPoleL.set(0.45, -0.5, -0.74).normalize();
      pose.elbowPoleR.set(-0.5, 0.25, -0.82).normalize();
      mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
        activeSide: 'L',
        kbMode: 'rack',
      });
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind === 'kb_halo' || kind === 'kb_figure_8') {
      const pose = makeStandingBase(
        kind === 'kb_figure_8' ? 0.72 : 0.88,
        kind === 'kb_figure_8' ? 0.38 : 0.03,
        kind === 'kb_figure_8' ? 0.34 : 0.18,
      );
      if (kind === 'kb_halo') {
        pose.handL.set(sin * 0.28 + 0.12, 1.54 + cos * 0.12, 0.34 + cos * 0.06);
        pose.handR.set(sin * 0.28 - 0.12, 1.54 + cos * 0.12, 0.34 + cos * 0.06);
        pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
        pose.elbowPoleR.set(-0.75, -0.45, -0.48).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_goblet' : equip);
      } else {
        pose.handL.set(sin * 0.32 + 0.18, 0.66 + Math.abs(cos) * 0.14, 0.32);
        pose.handR.set(sin * 0.32 - 0.18, 0.66 + Math.abs(cos) * 0.14, 0.32);
        mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
          activeSide: 'R',
          kbMode: 'hang',
        });
      }
      return { pose, phaseIndex, contraction01: 0.7, cycle01 };
    }

    if (kind === 'kb_clean_cycle' || kind === 'kb_snatch' || kind === 'kb_gorilla_row') {
      if (kind === 'kb_gorilla_row') {
        const pose = makeStandingBase(0.68, 0.86, 0.44);
        pose.pelvis.z = -0.2;
        pose.ribcage.set(0, 0.96, 0.18);
        pose.head.set(0, 1.1, 0.34);
        pose.torsoForward.set(0, -0.76, 0.65).normalize();
        const pullL = Math.max(0, sin);
        const pullR = Math.max(0, -sin);
        pose.handL.set(0.14, 0.46 + pullL * 0.34, 0.38 - pullL * 0.06);
        pose.handR.set(-0.14, 0.46 + pullR * 0.34, 0.38 - pullR * 0.06);
        pose.elbowPoleL.set(0.35, 0.65, -0.66).normalize();
        pose.elbowPoleR.set(-0.35, 0.65, -0.66).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_dual' : equip, {
          kbMode: 'hang',
        });
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }
      const pose = makeStandingBase(0.86 - depth * 0.26, depth * 0.52, 0.24);
      const topY = kind === 'kb_snatch' ? 1.82 : 1.38;
      const hw = equip === 'kettlebell_dual' ? 0.36 : 0.34;
      pose.handL.set(hw, THREE.MathUtils.lerp(0.54, topY, drive), 0.38 - drive * 0.14);
      pose.handR.set(
        -hw,
        equip === 'kettlebell_dual' ? THREE.MathUtils.lerp(0.54, topY, drive) : 0.92,
        0.38 - drive * 0.14,
      );
      mountHeldEquipment(eq, pose, equip === 'none' ? 'kettlebell_single' : equip, {
        activeSide: equip === 'kettlebell_dual' ? 'both' : 'L',
        kbMode: 'hang',
      });
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. STEEL MACE & INDIAN CLUB FLOWS
    // -----------------------------------------------------------------------
    if (kind === 'mace_360' || kind === 'mace_flow' || kind === 'club_mill') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const pose = makeStandingBase(kind === 'mace_flow' ? 0.84 - wave * 0.24 : 0.88, 0.06, 0.24);
      if (kind === 'mace_360') {
        const sx = sin * 0.26;
        const sy = 1.32 + cos * 0.24;
        pose.handL.set(sx + 0.22, sy, 0.36);
        pose.handR.set(sx - 0.22, sy, 0.36);
        pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
        pose.elbowPoleR.set(-0.75, -0.45, -0.48).normalize();
        positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
      } else if (kind === 'club_mill') {
        pose.handL.set(0.32 + sin * 0.24, 1.24 + cos * 0.34, 0.34);
        pose.handR.set(-0.32 - sin * 0.24, 1.24 - cos * 0.34, 0.34);
        pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
        pose.elbowPoleR.set(-0.65, -0.45, -0.6).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'dumbbells' : equip, { grip: 'neutral' });
      } else {
        const tw = sin * 0.52;
        pose.torsoForward.set(Math.sin(tw), -0.14, Math.cos(tw)).normalize();
        pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        pose.handL.set(0.28 + sin * 0.24, 1.06 + cos * 0.24, 0.38);
        pose.handR.set(-0.28 + sin * 0.24, 1.06 - cos * 0.24, 0.38);
        positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
      }
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. STRONGMAN & OLYMPIC TECHNICAL COMPLEXES
    // -----------------------------------------------------------------------
    if (kind === 'strongman_sandbag_load' || kind === 'strongman_overhead') {
      const crouch = depth * 0.36;
      const pose = makeStandingBase(0.86 - crouch, depth * 0.42, 0.26);
      const topY = kind === 'strongman_overhead' ? 1.82 : 1.38;
      pose.handL.set(0.22, THREE.MathUtils.lerp(0.56, topY, drive), 0.32);
      pose.handR.set(-0.22, THREE.MathUtils.lerp(0.56, topY, drive), 0.32);
      pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
      pose.elbowPoleR.set(-0.65, -0.45, -0.6).normalize();
      mountHeldEquipment(eq, pose, equip === 'none' ? 'sandbag' : equip);
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (kind === 'strongman_yoke_walk') {
      showTurfTrack(eq, { scrollCycle: t * 2, scrollDir: -1 });
      const liftL = Math.max(0, cos) * 0.08;
      const liftR = Math.max(0, -cos) * 0.08;
      const pose = makeStandingBase(0.88 - Math.abs(sin) * 0.02, 0.04, 0.18);
      pose.footL.set(0.16, 0.004 + liftL, sin * 0.32);
      pose.footR.set(-0.16, 0.004 + liftR, -sin * 0.32);
      pose.handL.set(0.36, 1.38, -0.06);
      pose.handR.set(-0.36, 1.38, -0.06);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'barbell' : equip);
      return { pose, phaseIndex, contraction01: 0.85, cycle01 };
    }

    if (kind === 'oly_snatch_balance' || kind === 'oly_split_jerk' || kind === 'oly_high_pull') {
      const crouch = kind === 'oly_snatch_balance' ? depth * 0.44 : depth * 0.24;
      const pose = makeStandingBase(
        0.86 - crouch,
        kind === 'oly_high_pull' ? depth * 0.44 : 0.06,
        0.22,
      );
      if (kind === 'oly_split_jerk') {
        const split = drive * 0.36;
        pose.footL.set(0.16, 0.004, split);
        pose.footR.set(-0.18, 0.004, -split);
      }
      const w = kind === 'oly_snatch_balance' ? 0.48 : 0.32;
      const y =
        kind === 'oly_high_pull'
          ? THREE.MathUtils.lerp(0.52, 1.34, drive)
          : kind === 'oly_snatch_balance'
            ? pose.head.y + 0.36
            : THREE.MathUtils.lerp(1.36, 1.88, drive);
      const zBar = kind === 'oly_high_pull' ? 0.28 : kind === 'oly_split_jerk' ? 0.24 : 0.08;
      pose.handL.set(w, y, zBar);
      pose.handR.set(-w, y, zBar);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'barbell' : equip);
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. GYMNASTICS & STREET WORKOUT SKILL TREE
    // -----------------------------------------------------------------------
    if (kind === 'gym_flag_prep') {
      eq.pullupRig.visible = true;
      const hold = 0.72 + sin * 0.05;
      const pose = {
        pelvis: new THREE.Vector3(-0.34, 1.04 + hold * 0.12, 0.36),
        ribcage: new THREE.Vector3(-0.08, 1.38, 0.36),
        head: new THREE.Vector3(0.06, 1.54, 0.36),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-0.7, -0.7, 0).normalize(),
        handL: new THREE.Vector3(0.32, 1.88, 0.14),
        handR: new THREE.Vector3(0.32, 1.18, 0.14),
        footL: new THREE.Vector3(-0.82, 0.88 + hold * 0.24, 0.36),
        footR: new THREE.Vector3(-0.78, 0.62 + hold * 0.24, 0.36),
        elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(0.2, -0.3, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.5, 0.86).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.5, 0.86).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.92, cycle01 };
    }

    if (kind === 'gym_candlestick') {
      eq.floorMat.visible = true;
      const lift = wave;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.32 + lift * 0.38, -0.08),
        ribcage: new THREE.Vector3(0, 0.22 + lift * 0.12, -0.34),
        head: new THREE.Vector3(0, 0.2, -0.54),
        torsoForward: new THREE.Vector3(0, 0.55, 0.84).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.36, 0.14, -0.32),
        handR: new THREE.Vector3(-0.36, 0.14, -0.32),
        footL: new THREE.Vector3(0.12, 0.48 + lift * 0.94, 0.36 - lift * 0.44),
        footR: new THREE.Vector3(-0.12, 0.48 + lift * 0.94, 0.36 - lift * 0.44),
        elbowPoleL: new THREE.Vector3(0.75, 0.15, -0.64).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, 0.15, -0.64).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.2, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.2, 0.96).normalize(),
      };
      return { pose, phaseIndex, contraction01: lift, cycle01 };
    }

    if (kind === 'gym_handstand_skill') {
      eq.floorMat.visible = true;
      const sway = sin * 0.04;
      const straddle = variant === 1 ? 0.46 : 0.12;
      const pose = {
        pelvis: new THREE.Vector3(sway, 1.12, -0.04),
        ribcage: new THREE.Vector3(sway * 0.5, 0.68, -0.04),
        head: new THREE.Vector3(0, 0.48, -0.04),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.04, 0),
        handR: new THREE.Vector3(-0.24, 0.04, 0),
        footL: new THREE.Vector3(straddle + sway, 1.88, -0.06),
        footR: new THREE.Vector3(-straddle + sway, 1.88, -0.06),
        elbowPoleL: new THREE.Vector3(0.5, 0.2, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, 0.2, -0.84).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0, 0.99).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0, 0.99).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: 0.9, cycle01 };
    }

    if (kind === 'gym_ring_skill') {
      const open = variant === 1 ? 0.56 : 0.36;
      const pelY = 1.08 + sin * 0.05;
      const pose = {
        pelvis: new THREE.Vector3(0, pelY, -0.02),
        ribcage: new THREE.Vector3(0, pelY + 0.44, -0.02),
        head: new THREE.Vector3(0, pelY + 0.64, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(open, 1.32, 0.04),
        handR: new THREE.Vector3(-open, 1.32, 0.04),
        footL: new THREE.Vector3(0.11, pelY - 0.72, -0.06),
        footR: new THREE.Vector3(-0.11, pelY - 0.72, -0.06),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0, 0.99).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0, 0.99).normalize(),
        handPostureL: 'grip' as const,
        handPostureR: 'grip' as const,
      };
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.88, cycle01 };
    }

    // Parallette V-sit / Tuck-planche / Manna prep
    eq.use('parallettes');
    const vLift = variant === 1 ? 0.56 : 0.32;
    const pose = makeSeatedBase(0.28, -0.04, -0.1, 0.66, 0.14);
    pose.handL.set(0.24, 0.18, 0);
    pose.handR.set(-0.24, 0.18, 0);
    pose.footL.set(0.11, vLift + sin * 0.04, 0.68);
    pose.footR.set(-0.11, vLift + sin * 0.04, 0.68);
    pose.handPostureL = 'grip';
    pose.handPostureR = 'grip';
    return { pose, phaseIndex, contraction01: 0.92, cycle01 };
  };
}
