import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  positionBandBetween,
  positionCableDHandle,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  makePressBase,
  type PressBase,
} from '@/reboot/workout/studio3d/animations/builders/push/bases';
import {
  ARM_REACH,
  breath,
  gripWithThumb,
  handOnHip,
  holdCrossover,
  layStrands,
  lockedAlong,
  mix,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type HorizontalPushSpec = {
  kind: 'horizontal';
  base: Extract<PressBase, 'stand' | 'stagger' | 'half_kneel' | 'tall_kneel'>;
  /** `cables` is the twin crossover, `cable` one tower behind; both pull backward. */
  load: 'cables' | 'cable' | 'band' | 'wall';
  /**
   * `punch` keeps the arms straight and only slides the shoulder blades;
   * `squeeze` presses with the palms together.
   */
  move: 'press' | 'fly' | 'punch' | 'squeeze' | 'wall_hold';
  sides?: 'both' | 'right';
  /** Height of the pulley or anchor, in metres. */
  from?: number;
  /** Where the arms finish: `up` toward the face, `down` toward the hips. */
  finish?: 'level' | 'up' | 'down';
  lean?: number;
};

const FINISH = { level: -0.04, up: 0.34, down: -0.5 } as const;

/** Blends open, middle and closed arm directions along a smooth arc. */
function arcDirection(open: THREE.Vector3, middle: THREE.Vector3, close: THREE.Vector3, t: number) {
  const a = open.clone().normalize().lerp(middle.clone().normalize(), t).normalize();
  const b = middle.clone().normalize().lerp(close.clone().normalize(), t).normalize();
  return a.lerp(b, t).normalize();
}

export function createHorizontalPushEvaluator(spec: HorizontalPushSpec): ExerciseEvaluator {
  const { base, load, move, sides = 'both', from = 1.22, finish = 'level' } = spec;
  const working: readonly Side[] = sides === 'both' ? SIDES : ['R'];
  const kneeling = base === 'half_kneel' || base === 'tall_kneel';

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    const press = 1 - depth;
    const pose = makePressBase(eq, base, { lean: spec.lean ?? (kneeling ? 0.05 : 0.1) });
    if (move === 'wall_hold') return holdWall(eq, pose, cycle01, phaseIndex);

    for (const side of working) {
      if (move === 'press') pressHand(pose, side, press);
      else if (move === 'fly') flyHand(pose, side, press);
      else if (move === 'squeeze') squeezeHand(pose, side, press);
      else {
        pose[`shoulderProtract${side}`] = mix(-0.035, 0.045, press);
        pose[`hand${side}`].copy(lockedAlong(pose, side, v(0.02, -0.02, 1)));
        pose[`elbowPole${side}`].copy(on(side, v(0.6, -0.7, -0.2))).normalize();
      }
    }
    if (sides === 'right') handOnHip(pose, 'L');
    mountLoad(eq, pose, press);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  };

  function pressHand(pose: RigPose, side: Side, press: number) {
    pose[`shoulderProtract${side}`] = mix(-0.02, 0.02, press);
    const s = shoulderAt(pose, side);
    const low = s
      .clone()
      .add(on(side, v(0.17, finish === 'down' ? -0.06 : finish === 'up' ? -0.17 : -0.12, 0.1)));
    const cross = sides === 'right' ? -0.22 : -0.24;
    const high = lockedAlong(pose, side, v(cross, FINISH[finish], 1));
    // Hands travel out in front first, then converge
    const hand = low.lerp(high, press);
    hand.x += 0.03 * Math.sin(press * Math.PI) * (side === 'L' ? 1 : -1);
    pose[`hand${side}`].copy(hand);
    const drop = finish === 'down' ? 0.1 : -0.55;
    pose[`elbowPole${side}`].copy(on(side, v(0.8, drop, -0.35))).normalize();
  }

  function flyHand(pose: RigPose, side: Side, press: number) {
    const s = shoulderAt(pose, side);
    const inward = sides === 'right' ? -0.55 : -0.36;
    const dir =
      finish === 'down'
        ? arcDirection(v(0.95, 0.24, 0.2), v(0.62, -0.18, 0.8), v(inward, -0.62, 0.78), press)
        : finish === 'up'
          ? arcDirection(v(0.72, -0.68, 0.16), v(0.46, -0.2, 0.86), v(inward, 0.3, 0.92), press)
          : arcDirection(v(0.97, -0.05, 0.2), v(0.62, -0.05, 0.8), v(inward, -0.05, 0.94), press);
    pose[`hand${side}`].copy(s).addScaledVector(on(side, dir), 0.475);
    const pole = finish === 'down' ? v(0.68, 0.22, -0.7) : v(0.62, -0.4, -0.67);
    pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
  }

  function squeezeHand(pose: RigPose, side: Side, press: number) {
    const s = shoulderAt(pose, side);
    const far = Math.sqrt(ARM_REACH ** 2 - (Math.abs(s.x) - 0.02) ** 2 - 0.04 ** 2);
    const at = v(0.018, s.y - 0.04, s.z + mix(0.24, far, press));
    plantHand(pose, side, on(side, at), on(side, v(1, 0, 0)), v(0, 0.55, 0.83));
    pose[`elbowPole${side}`].copy(on(side, v(0.85, -0.35, -0.3))).normalize();
  }

  function mountLoad(eq: EquipmentSet, pose: RigPose, press: number) {
    const thumb = move === 'press' ? v(-0.9, 0.42, 0) : v(0, 1, 0);
    if (load === 'cables') {
      if (sides === 'right') {
        // The far handle stays parked on its pulley
        const keep = pose.handL.clone();
        pose.handL.set(1.0, from - 0.03, -0.02);
        holdCrossover(eq, pose, from, thumb);
        pose.handL.copy(keep);
        handOnHip(pose, 'L');
        pose.handGripAxisL = undefined;
      } else {
        holdCrossover(eq, pose, from, thumb);
      }
      return;
    }
    if (load === 'cable') {
      eq.cableTower.visible = true;
      eq.cableTower.rotation.y = Math.PI;
      eq.cableTower.position.set(-0.64, 0, -0.15);
      eq.cableStack.position.y = 0.5 + press * 0.38;
      gripWithThumb(pose, 'R', v(0, 1, 0));
      positionCableDHandle(eq, v(0, from, 0.98), toTowerLocal(eq, pose.handR));
      return;
    }
    const band = eq.use('resistanceBand');
    if (move === 'squeeze') {
      // Round the back at armpit height and forward past both sides of the chest
      const { x: outX, y, z } = v(0.205, pose.ribcage.y - 0.2, pose.ribcage.z);
      const kit = showPressKit(eq.use('pressKit'), ['backBand']);
      kit.backBand.position.set(0, y, z - 0.135);
      const wrists = SIDES.map((side) =>
        pose[`hand${side}`].clone().add(on(side, v(0.02, -0.05, -0.05))),
      );
      const flank = v(outX, y, z + 0.05);
      const back = v(0.16, y, z - 0.135);
      layStrands(band.segments, [
        [wrists[0], flank],
        [flank, back],
        [wrists[1], on('R', flank)],
        [on('R', flank), on('R', back)],
      ]);
      return;
    }
    // Looped round a rail behind the lifter
    const kit = showPressKit(eq.use('pressKit'), ['barStand']);
    kit.barStand.position.set(0, 0, -1.15);
    kit.lowBar.position.y = from;
    for (const side of working) gripWithThumb(pose, side, on(side, thumb));
    const reachX = sides === 'both' ? 0.3 : 0.38;
    const anchor = v(reachX, from, -1.13);
    layStrands(
      band.segments,
      working.map((side) => [pose[`hand${side}`], on(side, anchor)] as const),
    );
    if (sides === 'both') {
      positionBandBetween({ root: band.root, segments: [band.segments[2]] }, [
        anchor,
        on('R', anchor),
      ]);
    }
  }
}

/** Both palms pressing hard into a wall that does not move. */
function holdWall(eq: EquipmentSet, pose: RigPose, cycle01: number, phaseIndex: 0 | 1 | 2 | 3) {
  const wall = eq.use('studioWall').root;
  const face = 0.5;
  wall.rotation.y = Math.PI;
  wall.position.set(0, 0, face - 0.395);
  const effort = 0.004 * breath(cycle01);
  pose.ribcage.z += effort;
  for (const side of SIDES) {
    const s = shoulderAt(pose, side);
    plantHand(pose, side, on(side, v(0.25, s.y - 0.06, face - 0.012)), v(0, 0, -1), v(0, 1, 0));
    pose[`elbowPole${side}`].copy(on(side, v(0.7, -0.7, -0.1))).normalize();
  }
  return { pose, phaseIndex, contraction01: 0.8, cycle01 };
}
