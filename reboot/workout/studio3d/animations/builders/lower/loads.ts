import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyBarGrip,
  applyThumbGrip,
  positionBarBetween,
  positionKettlebellAtHand,
  positionLandmineTo,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  applyExtraLoad,
  type ExtraLoad,
} from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  clamp,
  lerp,
  onChest,
  setHand,
  signOf,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

/** What the figure carries and where, or what it does with free arms. */
export type LowerLoad =
  /** Arms rise in front as the hips drop, for balance. */
  | 'reach'
  | 'hands_on_hips'
  | 'hands_behind_head'
  | 'arms_at_sides'
  | 'back_bar'
  | 'low_bar'
  | 'front_bar'
  | 'cross_arm_bar'
  | 'zombie_bar'
  | 'overhead_bar'
  | 'overhead_dowel'
  | 'overhead_dumbbells'
  | 'zercher_bar'
  | 'smith_back'
  | 'smith_front'
  | 'goblet_kettlebell'
  | 'goblet_dumbbell'
  /** Weights in the hands at the sides; the single versions use `side`. */
  | 'dumbbells'
  | 'kettlebells'
  | 'dumbbell'
  | 'kettlebell'
  | 'rack_dumbbells'
  | 'shoulder_dumbbells'
  | 'rack_kettlebells'
  | 'rack_kettlebell'
  /** One weight held in both hands between the legs. */
  | 'hang_kettlebell'
  | 'hang_dumbbell'
  | 'hug_sandbag'
  | 'shoulder_sandbag'
  | 'zercher_sandbag'
  | 'plate_reach'
  | 'dumbbells_reach'
  /** Hinge loads that hang from straight arms; hinges.ts places these itself. */
  | 'bar'
  | 'dumbbells_front'
  | 'kettlebells_front'
  | 'sandbag'
  | 'landmine_hang'
  | 'arms_wide'
  | 'band_neck'
  | 'band_anchor'
  | 'cable_rope'
  /** One dumbbell lying across the hips. */
  | 'lap_dumbbell'
  | 'trap_bar'
  /** Hands on the flat frame rails, or out on the sleeves, instead of the raised handles. */
  | 'trap_bar_low'
  | 'trap_bar_wide'
  /** Fingers over the rims of the barbell plates. */
  | 'plate_rims'
  /** Light rod in front of the thighs, or held along the spine. */
  | 'dowel'
  | 'spine_dowel'
  | 'landmine_chest'
  | 'landmine_shoulder'
  /** Landmine held off the chest on longer arms at the top; the second one in a single hand. */
  | 'landmine_arms'
  | 'landmine_arm'
  | ExtraLoad;

const SIDES = ['L', 'R'] as const;

/** Hands hang straight down from the shoulders, `x` out from the middle. */
export function hangArms(pose: RigPose, x: number, forward = 0, length = 0.505) {
  for (const side of SIDES) {
    const s = signOf(side);
    const drop = Math.sqrt(Math.max(0.05, length ** 2 - (x - 0.196) ** 2));
    const shoulder = onChest(pose, s * 0.196, -0.022, 0);
    setHand(
      pose,
      side,
      v(pose.ribcage.x + s * x, shoulder.y - drop, shoulder.z + forward),
      v(s * 0.35, -0.3, -0.85),
    );
  }
}

function barAcross(eq: EquipmentSet, pose: RigPose, bar: THREE.Vector3) {
  eq.barbell.visible = true;
  eq.barbell.position.copy(bar);
  applyBarGrip(pose, 'pronated');
}

/** Stands a dumbbell on end, `below` under the hands that cup its top head. */
function uprightDumbbell(eq: EquipmentSet, pose: RigPose, below: number) {
  const mid = pose.handL.clone().lerp(pose.handR, 0.5);
  const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const up = below > 0.08 ? v(0, 1, 0) : spine;
  eq.dumbbellL.visible = true;
  eq.dumbbellL.position.copy(mid).addScaledVector(up, -below);
  eq.dumbbellL.quaternion.setFromUnitVectors(v(1, 0, 0), up);
}

/**
 * Puts the arms and the load where the exercise carries them. The trunk must be in place already,
 * because every position is measured from the chest.
 */
export function applyLoad(
  eq: EquipmentSet,
  pose: RigPose,
  load: LowerLoad,
  {
    side = 'R',
    depth = 0,
    landminePivotZ = LANDMINE_PIVOT_Z,
    grip,
  }: { side?: Side; depth?: number; landminePivotZ?: number; grip?: number } = {},
) {
  const both = (x: number, up: number, forward: number, elbow: [number, number, number]) => {
    for (const each of SIDES) {
      const s = signOf(each);
      setHand(pose, each, onChest(pose, s * x, up, forward), v(s * elbow[0], elbow[1], elbow[2]));
    }
  };
  const midHands = () => pose.handL.clone().lerp(pose.handR, 0.5);

  switch (load) {
    case 'reach': {
      const raise = 0.12 + 1.38 * clamp(depth, 0, 1);
      for (const each of SIDES) {
        const s = signOf(each);
        const shoulder = onChest(pose, s * 0.196, -0.022, 0);
        const reach = v(-s * 0.02, -Math.cos(raise) * 0.49, Math.sin(raise) * 0.49 + 0.02);
        setHand(pose, each, shoulder.add(reach), v(s * 0.5, -0.8, -0.3));
        pose[`handPosture${each}`] = 'neutral';
      }
      break;
    }
    case 'arms_at_sides':
      hangArms(pose, 0.27, 0.03, 0.5);
      pose.handPostureL = pose.handPostureR = 'neutral';
      break;
    case 'hands_on_hips':
      for (const each of SIDES) {
        const s = signOf(each);
        setHand(
          pose,
          each,
          pose.pelvis
            .clone()
            .add(v(s * 0.19, 0.07, 0))
            .addScaledVector(pose.torsoForward, 0.05),
          v(s, 0.05, -0.55),
        );
        pose[`handPosture${each}`] = 'fist';
      }
      break;
    case 'hands_behind_head':
      for (const each of SIDES) {
        const s = signOf(each);
        const back = pose.torsoForward.clone().multiplyScalar(-0.115);
        setHand(
          pose,
          each,
          pose.head
            .clone()
            .add(v(s * 0.085, 0, 0))
            .add(back),
          v(s, 0.1, 0.1),
        );
        pose[`handPosture${each}`] = 'fist';
      }
      break;
    case 'back_bar':
      both(0.36, 0.05, -0.095, [0.32, -0.9, -0.3]);
      barAcross(eq, pose, onChest(pose, 0, 0.05, -0.095));
      break;
    case 'low_bar':
      both(0.42, -0.02, -0.118, [0.34, -0.5, -0.85]);
      barAcross(eq, pose, onChest(pose, 0, -0.02, -0.118));
      break;
    case 'front_bar':
      both(0.24, 0.05, 0.125, [0.4, -0.2, 0.9]);
      barAcross(eq, pose, onChest(pose, 0, 0.05, 0.125));
      break;
    case 'cross_arm_bar':
      both(-0.12, 0.085, 0.14, [0.35, -0.08, 0.95]);
      barAcross(eq, pose, onChest(pose, 0, 0.05, 0.125));
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    case 'zombie_bar': {
      for (const each of SIDES) {
        const shoulder = onChest(pose, signOf(each) * 0.196, 0, 0);
        setHand(pose, each, shoulder.add(v(0, 0.03, 0.5)), v(signOf(each) * 0.6, -0.8, 0));
        pose[`handPosture${each}`] = 'neutral';
      }
      eq.barbell.visible = true;
      eq.barbell.position.copy(onChest(pose, 0, 0.065, 0.105));
      break;
    }
    case 'overhead_bar':
    case 'overhead_dowel': {
      const hand = v(
        grip ?? 0.46,
        pose.ribcage.y + (grip ? 0.48 : 0.42),
        Math.max(pose.ribcage.z - 0.02, -0.02),
      );
      for (const each of SIDES) {
        const s = signOf(each);
        setHand(pose, each, v(s * hand.x, hand.y, hand.z), v(s * 0.5, -0.5, -0.6));
      }
      clampPoseArms(pose);
      const bar = load === 'overhead_bar' ? eq.barbell : eq.use('mobilityDowel').root;
      bar.visible = true;
      positionBarBetween(bar, pose.handR, pose.handL);
      applyBarGrip(pose, 'pronated');
      break;
    }
    case 'overhead_dumbbells':
      for (const each of SIDES) {
        const s = signOf(each);
        setHand(
          pose,
          each,
          v(s * 0.24, pose.ribcage.y + 0.49, Math.max(pose.ribcage.z - 0.02, -0.02)),
          v(s * 0.7, -0.2, 0.4),
        );
      }
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
      break;
    case 'zercher_bar':
    case 'zercher_sandbag': {
      both(0.09, -0.02, 0.2, [0.22, -0.78, 0.58]);
      pose.handPostureL = pose.handPostureR = 'fist';
      const crook = solveArm(pose, 'L').elbow.lerp(solveArm(pose, 'R').elbow, 0.5);
      if (load === 'zercher_bar') {
        eq.barbell.visible = true;
        eq.barbell.position.copy(crook).add(v(0, 0.03, 0.035));
      } else {
        const { root } = eq.use('sandbag');
        root.scale.set(0.9, 0.9, 0.9);
        root.position.copy(crook).add(v(0, 0.12, 0.1));
      }
      break;
    }
    case 'smith_back': {
      const bar = onChest(pose, 0, 0.05, -0.095);
      both(0.4, 0.05, -0.095, [0.32, -0.9, -0.3]);
      eq.use('smithRack').bar.position.y = bar.y;
      eq.use('smithRack').root.position.z = bar.z - 0.04;
      applyBarGrip(pose, 'pronated');
      break;
    }
    case 'smith_front': {
      const bar = onChest(pose, 0, 0.05, 0.125);
      both(-0.12, 0.085, 0.14, [0.35, -0.08, 0.95]);
      pose.handPostureL = pose.handPostureR = 'fist';
      eq.use('smithRack').bar.position.y = bar.y;
      eq.use('smithRack').root.position.z = bar.z - 0.04;
      break;
    }
    case 'goblet_kettlebell':
      both(0.075, -0.05, 0.235, [0.42, -0.8, 0.2]);
      clampPoseArms(pose);
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, midHands(), v(0, 1, 0), pose.torsoForward);
      applyThumbGrip(pose, v(0, 1, 0), v(0, 1, 0));
      break;
    case 'goblet_dumbbell':
      both(0.06, 0, 0.215, [0.42, -0.8, 0.2]);
      clampPoseArms(pose);
      uprightDumbbell(eq, pose, 0.055);
      break;
    case 'dumbbells':
      hangArms(pose, 0.31);
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
      break;
    case 'kettlebells':
      hangArms(pose, 0.33);
      mountHeldEquipment(eq, pose, 'kettlebell_dual');
      break;
    case 'dumbbell':
    case 'kettlebell': {
      hangArms(pose, 0.32);
      const free = side === 'L' ? 'R' : 'L';
      const s = signOf(free);
      setHand(pose, free, onChest(pose, s * 0.42, -0.36, 0.02), v(s * 0.5, -0.2, -0.8));
      pose[`handPosture${free}`] = 'neutral';
      mountHeldEquipment(eq, pose, load === 'dumbbell' ? 'dumbbell_single' : 'kettlebell_single', {
        grip: 'neutral',
        activeSide: side,
      });
      break;
    }
    case 'rack_dumbbells':
      // The rear head of each dumbbell rests on the shoulder and the elbows point ahead.
      both(0.235, 0.085, 0.12, [0.3, -0.45, 0.85]);
      clampPoseArms(pose);
      for (const each of SIDES) {
        const bell = each === 'L' ? eq.dumbbellL : eq.dumbbellR;
        bell.visible = true;
        syncDumbbellToGrip(pose, each, bell, v(0, 0.1, 1));
      }
      break;
    case 'shoulder_dumbbells':
      // Bells sit on top of the shoulders with the elbows down, as in a dumbbell good morning.
      both(0.27, 0.075, 0.03, [0.55, -0.8, 0.3]);
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
      break;
    case 'rack_kettlebells':
      both(0.14, 0.03, 0.15, [0.4, -1, 0.2]);
      mountHeldEquipment(eq, pose, 'kettlebell_dual', { kbMode: 'rack' });
      break;
    case 'rack_kettlebell': {
      both(0.14, 0.03, 0.15, [0.4, -1, 0.2]);
      const free = side === 'L' ? 'R' : 'L';
      const s = signOf(free);
      setHand(pose, free, onChest(pose, s * 0.6, -0.1, 0.18), v(s * 0.3, -0.6, -0.6));
      pose[`handPosture${free}`] = 'neutral';
      mountHeldEquipment(eq, pose, 'kettlebell_single', { kbMode: 'rack', activeSide: side });
      break;
    }
    case 'hang_kettlebell':
      hangArms(pose, 0.05, 0.03);
      clampPoseArms(pose);
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, midHands(), v(0, 1, 0), v(0, 0, 1));
      applyBarGrip(pose, 'pronated');
      break;
    case 'hang_dumbbell':
      hangArms(pose, 0.05, 0.03);
      clampPoseArms(pose);
      uprightDumbbell(eq, pose, 0.0801);
      break;
    case 'hug_sandbag': {
      both(0.05, -0.17, 0.375, [1, -0.25, -0.1]);
      pose.handPostureL = pose.handPostureR = 'fist';
      const { root } = eq.use('sandbag');
      root.scale.set(0.68, 0.95, 0.95);
      root.position.copy(onChest(pose, 0, -0.14, 0.235));
      break;
    }
    case 'shoulder_sandbag': {
      const s = signOf(side);
      const { root } = eq.use('sandbag');
      root.scale.set(0.9, 0.85, 0.85);
      root.position.copy(onChest(pose, s * 0.2, 0.135, 0.03));
      root.quaternion.setFromUnitVectors(v(1, 0, 0), pose.torsoForward);
      setHand(pose, side, onChest(pose, s * 0.22, 0.08, 0.34), v(s * 0.5, -0.8, 0.3));
      const free = side === 'L' ? 'R' : 'L';
      setHand(pose, free, onChest(pose, s * 0.08, 0.06, 0.32), v(-s * 0.6, -0.7, 0.3));
      pose.handPostureL = pose.handPostureR = 'fist';
      break;
    }
    case 'dumbbells_reach':
      both(0.17, 0, 0.44, [0.6, -0.8, 0]);
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
      break;
    case 'plate_reach':
      // Straight arms hold the plate out in front as a counterbalance.
      for (const each of SIDES) {
        const s = signOf(each);
        const shoulder = onChest(pose, s * 0.196, -0.022, 0);
        const raise = 0.45 + 1.05 * clamp(depth, 0, 1);
        shoulder.add(v(-s * 0.03, -Math.cos(raise) * 0.49, Math.sin(raise) * 0.49));
        setHand(pose, each, shoulder, v(s * 0.6, -0.7, -0.2));
      }
      clampPoseArms(pose);
      {
        const { root } = eq.use('weightPlate');
        root.position.copy(midHands());
        root.rotation.set(0.2, 0, 0);
      }
      applyThumbGrip(pose, v(0, 1, 0), v(0, 1, 0));
      break;
    case 'trap_bar':
      hangArms(pose, 0.34);
      mountHeldEquipment(eq, pose, 'trap_bar');
      break;
    case 'landmine_chest':
      both(0.055, -0.05, 0.19, [0.42, -0.8, 0.2]);
      clampPoseArms(pose);
      landmineTo(eq, midHands(), landminePivotZ);
      break;
    case 'landmine_arms':
      both(0.055, lerp(-0.14, 0.05, depth), lerp(0.38, 0.29, depth), [1, -0.55, 0]);
      clampPoseArms(pose);
      landmineTo(eq, midHands(), landminePivotZ);
      break;
    case 'landmine_arm': {
      const s = signOf(side);
      const free = side === 'L' ? 'R' : 'L';
      setHand(
        pose,
        side,
        onChest(pose, s * 0.2, lerp(-0.1, 0.03, depth), lerp(0.36, 0.17, depth)),
        v(s * 0.4, -0.9, 0),
      );
      setHand(pose, free, onChest(pose, -s * 0.5, -0.24, 0.1), v(-s * 0.4, -0.5, -0.8));
      pose[`handPosture${free}`] = 'neutral';
      clampPoseArms(pose);
      landmineTo(eq, pose[`hand${side}`], landminePivotZ);
      break;
    }
    case 'landmine_shoulder': {
      const s = signOf(side);
      setHand(pose, side, onChest(pose, s * 0.17, 0.0, 0.17), v(s * 0.5, -0.9, 0.1));
      const free = side === 'L' ? 'R' : 'L';
      setHand(pose, free, onChest(pose, s * 0.07, -0.03, 0.2), v(-s * 0.6, -0.8, 0.1));
      clampPoseArms(pose);
      landmineTo(eq, onChest(pose, s * 0.15, 0.0, 0.18));
      break;
    }
    case 'spine_dowel': {
      // Touches the back of the head, the upper back and the tailbone.
      const { root } = eq.use('mobilityDowel');
      const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
      root.position.copy(onChest(pose, 0, -0.1, -0.165));
      root.scale.x = 0.82;
      root.quaternion.setFromUnitVectors(v(1, 0, 0), spine);
      setHand(pose, 'R', onChest(pose, -0.02, 0.145, -0.165), v(-1, 0.35, 0.1));
      setHand(pose, 'L', onChest(pose, 0.02, -0.33, -0.165), v(0.9, -0.1, -0.6));
      pose.handGripAxisR = spine.clone();
      pose.handGripAxisL = spine.clone().negate();
      break;
    }
    case 'trap_bar_low':
    case 'trap_bar_wide':
    case 'plate_rims':
    case 'dowel':
    case 'bar':
    case 'dumbbells_front':
    case 'kettlebells_front':
    case 'sandbag':
    case 'landmine_hang':
    case 'arms_wide':
    case 'band_neck':
    case 'band_anchor':
    case 'cable_rope':
    case 'lap_dumbbell':
      break;
    default:
      applyExtraLoad(eq, pose, load, side);
  }
}

/** Where a bar rests against the chest: its height along the spine and how far ahead. */
const REST = { smith_back: [0.05, -0.095], smith_front: [0.05, 0.125] } as const;

/**
 * A Smith bar cannot leave its vertical rails, so the trunk slides under it until the bar is back
 * on the line at `railZ`.
 */
export function underRail(pose: RigPose, load: keyof typeof REST, railZ: number) {
  const [up, forward] = REST[load];
  const shift = railZ - onChest(pose, 0, up, forward).z;
  for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.z += shift;
}

/** Floor distance from the landmine pivot to the tip when the held end is `height` above it. */
export const landmineRun = (y: number) =>
  Math.sqrt(LANDMINE_HOLD ** 2 - Math.min(LANDMINE_HOLD - 0.05, y - 0.08) ** 2);

/** Distance along the bar from its pivot to the sleeve end that the hands hold. */
export const LANDMINE_HOLD = 1.52;

/** World z of the landmine pivot, ahead of the figure. */
export const LANDMINE_PIVOT_Z = 1.28;

/** Swings the landmine round a fixed pivot, for a chest that travels sideways as well. */
export function landmineAround(eq: EquipmentSet, tip: THREE.Vector3, pivotZ: number) {
  const landmine = eq.use('landmine');
  const flat = v(tip.x, 0, tip.z - pivotZ);
  const away = flat.length();
  landmine.root.rotation.y = Math.atan2(flat.x, flat.z);
  landmine.root.position.set(0, 0, pivotZ).addScaledVector(flat, 0.78 / away);
  positionLandmineTo(landmine, v(0, tip.y, away - 0.78));
}

/** Swings the landmine, anchored on the floor ahead of the figure, so its end reaches `tip`. */
export function landmineTo(eq: EquipmentSet, tip: THREE.Vector3, pivotZ = LANDMINE_PIVOT_Z) {
  const landmine = eq.use('landmine');
  landmine.root.rotation.y = Math.PI;
  landmine.root.position.set(tip.x, 0, pivotZ - 0.78);
  positionLandmineTo(landmine, v(0, tip.y, pivotZ - 0.78 - tip.z));
}
