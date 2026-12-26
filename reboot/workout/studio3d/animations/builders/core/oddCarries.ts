import type * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  applyThumbGrip,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  arm,
  handTo,
  palm,
  reach,
  shoulderOf,
  SIDES,
  sign,
  vec,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Strongman stones, kegs, cans, thick handles and weights that hang from bands. */

const FORWARD = vec(0, 0, 1);
const UP = vec(0, 1, 0);
const DOWN = vec(0, -1, 0);

const thumbForward = (pose: RigPose, side: Side) =>
  applyThumbGrip(pose, side === 'L' ? FORWARD : undefined, side === 'R' ? FORWARD : undefined);

function bellOf(eq: EquipmentSet, side: Side) {
  const root = side === 'L' ? eq.kettlebell : eq.use('kettlebellR').root;
  root.visible = true;
  return root;
}

/** Hangs a kettlebell from a band loop. It bobs and swings a little behind the steps. */
export function hangBell(
  eq: EquipmentSet,
  side: Side,
  from: THREE.Vector3,
  drop: number,
  cycle01: number,
) {
  const beat = cycle01 * Math.PI * 2 + (side === 'L' ? 0 : 1.9);
  const handle = from
    .clone()
    .add(vec(0.012 * Math.sin(beat), -drop - 0.028 * Math.sin(beat * 2), 0.035 * Math.sin(beat)));
  const down = handle.clone().sub(from);
  const strap = showOddPart(eq, side === 'L' ? 'strapL' : 'strapR');
  strap.position.copy(from);
  strap.scale.set(1, down.length(), 1);
  strap.quaternion.setFromUnitVectors(DOWN, down.clone().normalize());
  positionKettlebellAtHand(bellOf(eq, side), handle, down.negate(), vec(1, 0, 0));
}

// ---------------------------------------------------------------------------
// One weight per hand
// ---------------------------------------------------------------------------

/** What each hand carries, the figure's left first. */
export const ODD_HANDS = {
  farmer_uneven_kettlebells: ['light_kettlebell', 'hang_kettlebell'],
  farmer_thick_dumbbells: ['thick_dumbbell', 'thick_dumbbell'],
  farmer_cloth_kettlebells: ['cloth_kettlebell', 'cloth_kettlebell'],
  farmer_hung_kettlebells: ['hung_kettlebell', 'hung_kettlebell'],
  farmer_cans: ['can', 'can'],
  rack_hung_kettlebells: ['front_hung_kettlebell', 'front_hung_kettlebell'],
  suitcase_kettlebell: ['free', 'hang_kettlebell'],
  suitcase_pinch_block: ['free', 'pinch_block'],
  suitcase_hung_kettlebell: ['free', 'hung_kettlebell'],
  suitcase_can: ['free', 'can'],
  suitcase_ammo_can: ['free', 'ammo_can'],
  rack_left_suitcase_right: ['rack_kettlebell', 'hang_kettlebell'],
  rack_left_suitcase_right_dumbbells: ['rack_dumbbell', 'hang_dumbbell'],
  rack_right_suitcase_left_dumbbells: ['hang_dumbbell', 'rack_dumbbell'],
  bottoms_up_rack_and_suitcase: ['hang_kettlebell', 'rack_bottoms_up'],
  overhead_left_rack_right: ['up_kettlebell', 'rack_kettlebell'],
  overhead_right_rack_left: ['rack_kettlebell', 'up_kettlebell'],
  overhead_and_rack_dumbbells: ['rack_dumbbell', 'up_dumbbell'],
  overhead_left_suitcase_right: ['up_kettlebell', 'hang_kettlebell'],
  overhead_and_suitcase_dumbbells: ['hang_dumbbell', 'up_dumbbell'],
  overhead_dual_bottoms_up: ['up_bottoms_up', 'up_bottoms_up'],
  overhead_hung_kettlebell: ['free', 'up_hung_kettlebell'],
} as const;

export type OddLoad =
  | 'light_kettlebell'
  | 'thick_dumbbell'
  | 'cloth_kettlebell'
  | 'hung_kettlebell'
  | 'front_hung_kettlebell'
  | 'up_hung_kettlebell'
  | 'can'
  | 'ammo_can'
  | 'pinch_block';

export function oddInHand(
  eq: EquipmentSet,
  pose: RigPose,
  side: Side,
  load: OddLoad,
  cycle01: number,
) {
  const s = sign(side);
  const hand = pose[`hand${side}`];
  pose[`handPosture${side}`] = 'grip';
  switch (load) {
    case 'light_kettlebell': {
      reach(pose, side, vec(s * 0.18, -1, 0.05));
      const bell = bellOf(eq, side);
      positionKettlebellAtHand(bell, hand, UP, vec(-s, 0, 0));
      bell.scale.setScalar(0.74);
      bell.position.y += 0.05 * 0.26;
      break;
    }
    case 'thick_dumbbell': {
      reach(pose, side, vec(s * 0.2, -1, 0.05));
      const dumbbell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
      dumbbell.visible = true;
      syncDumbbellToGrip(pose, side, dumbbell, FORWARD);
      const sleeve = showOddPart(eq, side === 'L' ? 'sleeveL' : 'sleeveR');
      sleeve.position.copy(dumbbell.position);
      sleeve.quaternion.copy(dumbbell.quaternion);
      return;
    }
    case 'cloth_kettlebell': {
      reach(pose, side, vec(s * 0.22, -1, 0.05));
      showOddPart(eq, side === 'L' ? 'clothL' : 'clothR').position.copy(hand);
      const handle = hand.clone().add(vec(0, -0.175, 0));
      positionKettlebellAtHand(bellOf(eq, side), handle, UP, vec(-s, 0, 0));
      break;
    }
    case 'hung_kettlebell':
      reach(pose, side, vec(s * 0.3, -1, 0.05));
      hangBell(eq, side, hand, 0.2, cycle01);
      break;
    case 'front_hung_kettlebell':
      arm(pose, side, vec(s * 0.2, -1, 0.3), vec(s * 0.12, 0.3, 1), 'grip');
      hangBell(eq, side, hand, 0.24, cycle01);
      pose[`handGripAxis${side}`] = vec(0, -s, 0);
      return;
    case 'up_hung_kettlebell':
      pose[`shoulderLift${side}`] = 0.03;
      reach(pose, side, vec(s * 0.4, 1, 0));
      hangBell(eq, side, hand, 0.4, cycle01);
      pose[`handGripAxis${side}`] = vec(0, 0, 1);
      return;
    case 'can':
      reach(pose, side, vec(s * 0.24, -1, 0.02));
      showOddPart(eq, side === 'L' ? 'canL' : 'canR').position.copy(hand);
      break;
    case 'ammo_can':
      reach(pose, side, vec(s * 0.22, -1, 0.02));
      showOddPart(eq, 'ammoCan').position.copy(hand);
      break;
    case 'pinch_block':
      reach(pose, side, vec(s * 0.28, -1, 0.02));
      showOddPart(eq, 'pinchBlock').position.copy(hand);
  }
  thumbForward(pose, side);
}

// ---------------------------------------------------------------------------
// Both arms on one object
// ---------------------------------------------------------------------------

export type OddTogether =
  | 'farmer_trap_bar_hung'
  | 'plate_shield'
  | 'husafell'
  | 'shield_high'
  | 'keg_hug'
  | 'stone_hug'
  | 'hose_bundle'
  | 'hug_sandbag_across'
  | 'caber'
  | 'shoulder_keg'
  | 'overhead_plate'
  | 'overhead_keg'
  | 'overhead_sandbag'
  | 'zercher_beam'
  | 'zercher_axle'
  | 'zercher_camber'
  | 'zercher_bamboo';

/** A load held by both arms, or on the right shoulder with the left arm free. */
export function carryOdd(eq: EquipmentSet, pose: RigPose, move: OddTogether, cycle01: number) {
  const each = (place: (side: Side, s: number) => void) =>
    SIDES.forEach((side) => place(side, sign(side)));
  const chest = pose.ribcage.y;
  /** Palms up under the lower edge of something held against the chest. */
  const cradle = (x: number, y: number, z: number) =>
    each((side, s) =>
      palm(pose, side, vec(s * x, y, z), vec(s * 0.7, -0.6, -0.3), vec(-s * 0.5, 0.05, 1), DOWN),
    );

  switch (move) {
    case 'farmer_trap_bar_hung': {
      each((side, s) => {
        reach(pose, side, vec(s * 0.29, -1, 0.03));
        pose[`handPosture${side}`] = 'grip';
      });
      applyThumbGrip(pose, FORWARD, FORWARD);
      const bar = eq.use('trapBar').root;
      bar.position.set(0, pose.handL.y - 0.085, pose.handL.z);
      each((side, s) =>
        hangBell(eq, side, bar.position.clone().add(vec(s * 0.655, -0.02, 0)), 0.2, cycle01),
      );
      return;
    }
    case 'plate_shield': {
      const plates = [eq.use('weightPlate').root, eq.use('weightPlateR').root];
      plates.forEach((plate, i) => plate.position.set(0, chest - 0.1, 0.165 + i * 0.047));
      cradle(0.075, chest - 0.315, 0.19);
      return;
    }
    case 'husafell':
    case 'shield_high': {
      const y = chest - (move === 'husafell' ? 0.1 : 0.03);
      showOddPart(eq, 'huskStone').position.set(0, y, 0.215);
      cradle(0.08, y - 0.25, 0.21);
      return;
    }
    case 'keg_hug': {
      const y = chest - 0.12;
      showOddPart(eq, 'keg').position.set(0, y, 0.285);
      each((side, s) => {
        const at = vec(s * 0.075, y + (side === 'L' ? 0.07 : -0.14), 0.44);
        handTo(pose, side, at, vec(s, -0.2, 0.1), 'fist');
      });
      return;
    }
    case 'stone_hug': {
      const centre = vec(0, chest - 0.1, 0.3);
      showOddPart(eq, 'stone').position.copy(centre);
      each((side, s) => {
        const out = vec(s * 0.55, -0.5, 0.6).normalize();
        const at = centre.clone().addScaledVector(out, 0.178);
        palm(pose, side, at, vec(s, -0.4, 0), vec(-s * 0.8, -0.1, 0.6), out);
      });
      return;
    }
    case 'hose_bundle': {
      // Lies on the forearms, held in against the chest.
      each((side, s) => arm(pose, side, vec(s * 0.1, -1, 0.28), vec(-s * 0.42, 0.28, 1), 'fist'));
      const bundle = showOddPart(eq, 'hoseBundle');
      bundle.rotation.y = Math.PI / 2;
      bundle.position.set(0, solveArm(pose, 'L').elbow.y + 0.2, 0.25);
      return;
    }
    case 'hug_sandbag_across': {
      eq.use('sandbag').root.position.set(0, chest - 0.1, 0.245);
      each((side, s) => {
        const at = vec(s * 0.06, chest - 0.13, 0.38);
        handTo(pose, side, at, vec(s * 0.8, -0.7, 0.1), 'fist');
      });
      return;
    }
    case 'caber': {
      const base = vec(-0.12, chest - 0.42, 0.2);
      const log = showOddPart(eq, 'log');
      log.position.copy(base);
      log.scale.set(0.85, 0.78, 0.85);
      each((side, s) => {
        const at = base.clone().add(vec(s * 0.035, -0.05, 0.015));
        palm(pose, side, at, vec(s, -0.35, -0.2), vec(-s * 0.7, 0, 0.7), DOWN);
      });
      return;
    }
    case 'shoulder_keg': {
      const top = shoulderOf(pose, 'R');
      const keg = showOddPart(eq, 'keg');
      keg.rotation.x = Math.PI / 2;
      keg.position.set(-0.275, top.y + 0.205, top.z + 0.03);
      pose.shoulderLiftR = 0.012;
      const out = vec(-0.75, -0.65, 0).normalize();
      const at = keg.position
        .clone()
        .addScaledVector(out, 0.168)
        .add(vec(0, 0, 0.16));
      palm(pose, 'R', at, vec(-0.7, -0.6, 0.4), vec(-0.4, 0.5, 0.75), out);
      return;
    }
    case 'overhead_plate': {
      pose.shoulderLiftL = pose.shoulderLiftR = 0.03;
      each((side, s) => {
        reach(pose, side, vec(s * 0.055, 1, 0.02));
        pose[`handPosture${side}`] = 'grip';
      });
      const plate = eq.use('weightPlate').root;
      plate.position.set(0, pose.handL.y, pose.handL.z);
      plate.rotation.x = Math.PI / 2;
      applyThumbGrip(pose, vec(0, 0, -1), vec(0, 0, -1));
      return;
    }
    case 'overhead_keg':
    case 'overhead_sandbag': {
      pose.shoulderLiftL = pose.shoulderLiftR = 0.03;
      const keg = move === 'overhead_keg';
      each((side, s) => {
        reach(pose, side, vec(s * 0.02, 1, 0), 0.51);
        const at = pose[`hand${side}`].clone();
        palm(pose, side, at, vec(s * 0.4, 0, -0.9), vec(s * 0.15, 0, -1), DOWN);
      });
      const load = keg ? showOddPart(eq, 'keg') : eq.use('sandbag').root;
      if (keg) load.rotation.z = Math.PI / 2;
      load.position.set(0, pose.handL.y + (keg ? 0.172 : 0.126), pose.handL.z);
      return;
    }
    default:
      zercher(eq, pose, move, cycle01);
  }
}

/** A long load in the crooks of the elbows with the fists up by the chin. */
function zercher(eq: EquipmentSet, pose: RigPose, move: OddTogether, cycle01: number) {
  for (const side of SIDES) {
    const s = sign(side);
    const fists = move === 'zercher_beam' ? vec(-s * 0.3, 0.72, 0.7) : vec(-s * 0.36, 0.9, 0.3);
    arm(pose, side, vec(s * 0.12, -0.86, 0.54), fists, 'fist');
  }
  const thick = move === 'zercher_beam' ? 0.075 : move === 'zercher_axle' ? 0.012 : 0;
  const at = solveArm(pose, 'L')
    .elbow.clone()
    .lerp(solveArm(pose, 'R').elbow, 0.5)
    .add(vec(0, 0.058 + thick, 0.03));
  if (move === 'zercher_beam') {
    const beam = showOddPart(eq, 'log');
    beam.scale.set(0.95, 0.78, 0.95);
    beam.rotation.z = Math.PI / 2;
    beam.position.copy(at).add(vec(0.897, 0, 0));
  } else if (move === 'zercher_axle') {
    showOddPart(eq, 'axle').position.copy(at);
  } else if (move === 'zercher_camber') {
    const bar = showOddPart(eq, 'dropBar');
    bar.position.copy(at);
    bar.rotation.x = 0.16 * Math.sin(cycle01 * Math.PI * 4);
  } else {
    showOddPart(eq, 'bambooBar').position.copy(at);
    for (const side of SIDES) {
      hangBell(eq, side, at.clone().add(vec(sign(side) * 0.66, -0.01, 0)), 0.3, cycle01);
    }
  }
}
