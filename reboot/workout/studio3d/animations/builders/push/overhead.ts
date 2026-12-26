import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showPressArmKit } from '@/reboot/workout/studio3d/equipmentPressArmProps';
import { showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimArm,
  easeInOut,
  keyframes,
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
  armAtSide,
  armOutToSide,
  bellFor,
  breath,
  gripWithThumb,
  handOnHip,
  holdBar,
  holdBell,
  holdBellInverted,
  holdCrossover,
  holdDumbbell,
  holdMaceLevel,
  layStrands,
  lockedAbove,
  lockedAlong,
  mix,
  on,
  plantHand,
  pressWaves,
  relaxHand,
  shoulderAt,
  SIDES,
  thumbFor,
  turnedThumb,
  v,
  type Grip,
  type Phase,
  type Side,
  type Sides,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type OverheadPushSpec = {
  kind: 'overhead';
  base: PressBase;
  load:
    | 'barbell'
    | 'smith'
    | 'dumbbells'
    | 'dumbbell'
    | 'kettlebells'
    | 'kettlebell'
    | 'cables'
    | 'cable'
    | 'band'
    | 'plate'
    | 'sandbag'
    | 'ez_bar'
    /** Steel mace across the body, level; `spear` points it up and forward. */
    | 'mace'
    | 'spear'
    /** Held upright like torches: long maces gripped mid-shaft, or wooden clubs. */
    | 'maces'
    | 'clubs'
    | 'club'
    | 'none';
  sides?: Sides;
  grip?: Grip;
  /** Half the distance between the hands at the bottom, in metres. */
  width?: number;
  /** `behind` starts from the traps; `bradford` passes from front to back over the head. */
  path?: 'front' | 'behind' | 'bradford';
  /** Leg drive: `push` dips once, `jerk` also drops under the weight. */
  drive?: 'push' | 'jerk';
  /** Palms start facing the body and turn to the front. */
  arnold?: boolean;
  /** Every rep starts from rack pins at chin height. */
  pins?: boolean;
  /** Kettlebell held upside down. */
  inverted?: boolean;
  /** Holds the bell still with the elbow at shoulder height. */
  hold?: boolean;
  /** Arms stay overhead, pulling a band apart in quick small pulses. */
  pulse?: boolean;
  /** Straight arms travel up from the front instead of pressing. */
  sweep?: boolean;
  /** Bands run from the ends of the bar to the floor. */
  bands?: boolean;
  /** Elbows ride high in front, as under a log. */
  highElbows?: boolean;
  /** An oversized dumbbell resting on the shoulder. */
  oversized?: boolean;
};

/** Down with the weight, dip, drive, lockout. */
export function legDriveWaves(cycle01: number, jerk: boolean) {
  const press = keyframes(cycle01, [
    [0, 1],
    [0.3, 0],
    [0.47, 0],
    [0.64, 1],
  ]);
  const dip = keyframes(cycle01, [
    [0, 0],
    [0.33, 0],
    [0.46, 1],
    [0.56, 0],
    ...(jerk
      ? ([
          [0.66, 1.05],
          [0.72, 1.05],
          [0.9, 0],
        ] as const)
      : []),
  ]);
  const phase: Phase = cycle01 < 0.32 ? 0 : cycle01 < 0.47 ? 1 : cycle01 < 0.64 ? 2 : 3;
  return { press, dip, phase };
}

export function createOverheadPushEvaluator(spec: OverheadPushSpec): ExerciseEvaluator {
  const { base, load, sides = 'both', path = 'front' } = spec;
  const single =
    load === 'dumbbell' ||
    load === 'kettlebell' ||
    load === 'cable' ||
    load === 'club' ||
    spec.hold;
  const oneArm = single || sides === 'right';
  const isBar = load === 'barbell' || load === 'smith' || load === 'ez_bar' || load === 'mace';
  const torch = load === 'maces' || load === 'clubs' || load === 'club';
  const grip = spec.grip ?? 'pronated';
  const width =
    spec.width ??
    (isBar
      ? 0.31
      : load === 'kettlebells' || load === 'kettlebell'
        ? 0.2
        : grip === 'neutral'
          ? 0.24
          : 0.3);

  return (ctx) => {
    const { eq, cycle01 } = ctx;
    if (spec.hold) return holdInverted(eq, base, cycle01, ctx.phaseIndex);
    if (spec.pulse) return pulseBand(eq, base, width, cycle01, ctx.phaseIndex);
    if (load === 'spear') return pressSpear(eq, base, 1 - ctx.depth, cycle01, ctx.phaseIndex);
    let p = pressWaves(ctx, sides);
    let dip = 0;
    if (spec.drive) {
      const drive = legDriveWaves(cycle01, spec.drive === 'jerk');
      p = { L: drive.press, R: drive.press, phase: drive.phase };
      dip = drive.dip * 0.11;
    }
    const pose = makePressBase(eq, base, { dip });
    const { y: ribY, z: ribZ } = pose.ribcage;

    if (path === 'bradford') {
      // Clears the crown between the collarbones and the base of the neck, elbows never locking
      const back = 0.5 - 0.5 * Math.cos((cycle01 - 0.3) * Math.PI * 2);
      const y = ribY + 0.085 + 0.3 * Math.sin(back * Math.PI);
      const z = ribZ + 0.02 + 0.155 * Math.cos(back * Math.PI);
      for (const side of SIDES) {
        pose[`hand${side}`].copy(on(side, v(width, y, z)));
        pose[`elbowPole${side}`].copy(on(side, v(0.5, -0.72, mix(0.5, -0.15, back)))).normalize();
        pose[`shoulderLift${side}`] = 0.02 * Math.sin(back * Math.PI);
      }
      holdBar(eq.barbell, pose);
      const phase: Phase =
        cycle01 < 0.18 || cycle01 > 0.94 ? 0 : cycle01 < 0.4 ? 1 : cycle01 < 0.7 ? 2 : 3;
      return {
        pose,
        phaseIndex: phase,
        contraction01: 0.5 + 0.5 * Math.sin(back * Math.PI),
        cycle01,
      };
    }

    for (const side of SIDES) {
      if (oneArm && side === 'L') continue;
      if (spec.sweep) sweepHand(pose, side, p[side]);
      else pressHand(pose, side, p[side], ribY, ribZ);
    }
    if (oneArm) {
      if (spec.oversized) armOutToSide(pose, 'L', 0.2);
      else if (base === 'stand' || base === 'stagger') armAtSide(pose, 'L');
      else handOnHip(pose, 'L');
    }
    mountLoad(eq, pose, p);
    return { pose, phaseIndex: p.phase, contraction01: (p.L + p.R) / 2, cycle01 };
  };

  function pressHand(pose: RigPose, side: Side, p: number, ribY: number, ribZ: number) {
    pose[`shoulderLift${side}`] = 0.038 * p;
    const reclined = base === 'bench_back';
    const low = v(width, ribY + 0.07, ribZ + 0.17);
    let topX = isBar || load === 'band' ? width : 0.2;
    let topZ = ribZ + 0.02;
    let pole = v(0.44, -0.72, 0.52);
    let clear = 0.55;
    if (reclined) low.y += 0.025;
    if (grip === 'neutral') low.z += 0.02;
    if (load === 'kettlebells' || load === 'kettlebell') {
      low.set(spec.inverted ? 0.25 : width, ribY + (spec.inverted ? 0.05 : 0.02), ribZ + 0.225);
      topX = 0.21;
      pole = v(mix(0.12, 0.5, p), -0.85, mix(0.4, 0.2, p));
    }
    if (load === 'none') {
      low.set(0.24, ribY + 0.02, ribZ + 0.15);
      topX = 0.17;
    }
    if (torch) {
      // Fist in front of the shoulder, elbow under it, so the shaft can stand upright
      low.set(0.21, ribY - 0.02, ribZ + 0.27);
      topX = 0.21;
      topZ += 0.06;
      pole = v(0.25, -0.9, mix(-0.1, 0.35, p));
    }
    if (spec.highElbows) {
      low.set(0.2, ribY + 0.05, ribZ + 0.2);
      pole = v(0.28, mix(-0.35, -0.7, p), 0.85);
    }
    if (spec.oversized) {
      low.set(0.22, ribY + 0.12, ribZ + 0.13);
      pole = v(0.4, mix(-0.3, -0.7, p), 0.8);
    }
    if (load === 'plate') {
      low.set(0.205, ribY + 0.06, ribZ + 0.24);
      topX = 0.205;
      pole = v(0.3, -0.75, 0.55);
    }
    if (load === 'sandbag') {
      low.set(0.19, ribY + 0.02, ribZ + 0.24);
      topX = 0.19;
      pole = v(0.3, -0.8, 0.5);
    }
    if (load === 'cable' || load === 'cables') topX = 0.17;
    if (load === 'band') {
      // Keeps the strand in front of the arm
      topZ += 0.055;
      pole = v(0.75, -0.55, 0.1);
    }
    if (load === 'plate') topZ += 0.03;
    if (spec.pins) low.y += 0.09;
    if (path === 'behind') {
      low.set(width, ribY + 0.095, ribZ - (load === 'smith' ? 0.165 : 0.135));
      topZ = ribZ - 0.02;
      pole = v(0.35, -0.9, -0.12);
      clear = 0.7;
    }
    if (load === 'smith') {
      // The rails allow no drift, so the bar stays just clear of the head all the way
      topZ = low.z;
      pole = path === 'behind' ? pole : v(0.5, -0.75, 0.4);
    }
    const high = lockedAbove(pose, side, topX, topZ);
    let x = mix(low.x, topX, p);
    if (spec.arnold) {
      x = 0.17 + Math.sin(p * Math.PI) * 0.15 + p * (topX - 0.17);
      low.y += 0.005;
      pole = v(0.25 + p * 0.5, -0.7, 0.65 - p * 0.35);
    }
    const y = mix(low.y, high.y, p);
    const z = mix(low.z, topZ, easeInOut((p - clear) / (1 - clear)));
    pose[`hand${side}`].copy(on(side, v(x, y, z)));
    pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
  }

  /** A straight arm rising from chest height in front to overhead. */
  function sweepHand(pose: RigPose, side: Side, p: number) {
    pose[`shoulderLift${side}`] = 0.03 * p;
    const angle = mix(1.5, 3.02, p);
    pose[`hand${side}`].copy(lockedAlong(pose, side, v(0.06, -Math.cos(angle), Math.sin(angle))));
    pose[`elbowPole${side}`].copy(on(side, v(0.9, -0.2, 0.1))).normalize();
  }

  function mountLoad(eq: EquipmentSet, pose: RigPose, p: { L: number; R: number }) {
    switch (load) {
      case 'barbell': {
        holdBar(eq.barbell, pose, grip === 'supinated' ? 'supinated' : 'pronated');
        if (spec.bands) {
          const end = pose.handL.clone().setX(0.72);
          const floor = v(0.72, 0.02, pose.ribcage.z);
          layStrands(eq.use('resistanceBand').segments, [
            [end, floor],
            [on('R', end), on('R', floor)],
          ]);
        }
        if (spec.pins) {
          const kit = showPressKit(eq.use('pressKit'), ['rack']);
          kit.rack.position.set(0, 0, 0.06);
          kit.pins.position.y = pose.ribcage.y + 0.16 - 0.034;
        }
        break;
      }
      case 'ez_bar':
        holdBar(eq.use('ezBar').root, pose);
        break;
      case 'mace':
        holdMaceLevel(eq, pose);
        break;
      case 'maces':
      case 'clubs':
      case 'club': {
        const kind = load === 'maces' ? 'mace' : 'club';
        const kit = showPressArmKit(
          eq.use('pressArmKit'),
          load === 'club' ? ['clubR'] : [`${kind}L`, `${kind}R`],
        );
        for (const side of SIDES) {
          if (single && side === 'L') continue;
          holdTorch(pose, side, kit[`${kind}${side}`], load === 'maces' ? 0.45 : -0.03);
        }
        break;
      }
      case 'none':
        for (const side of SIDES) relaxHand(pose, side);
        break;
      case 'smith': {
        const smith = eq.use('smithRack');
        smith.root.position.set(0, 0, pose.handL.z - 0.04);
        smith.bar.position.set(0, pose.handL.y, 0.04);
        pose.handGripAxisL = v(1, 0, 0);
        pose.handGripAxisR = v(1, 0, 0);
        break;
      }
      case 'dumbbells':
      case 'dumbbell':
        for (const side of SIDES) {
          if (single && side === 'L') continue;
          const thumb = spec.arnold ? turnedThumb(1 - p[side], side) : thumbFor(grip, side);
          if (spec.oversized) eq.dumbbellR.scale.setScalar(1.35);
          holdDumbbell(eq, pose, side, thumb);
        }
        break;
      case 'kettlebells':
      case 'kettlebell':
        for (const side of SIDES) {
          if (single && side === 'L') continue;
          const bell = bellFor(eq, side, load === 'kettlebells');
          if (spec.inverted) holdBellInverted(pose, side, bell);
          else holdBell(pose, side, bell, v(-0.55 * (1 - p[side]), 0, 0.9));
        }
        break;
      case 'cables':
        holdCrossover(eq, pose, 0.3, thumbFor(grip, 'L'));
        break;
      case 'cable': {
        // The low pulley stands just behind the working side
        eq.cableTower.visible = true;
        eq.cableTower.rotation.y = Math.PI;
        eq.cableTower.position.set(-0.68, 0, 0.5);
        eq.cableStack.position.y = 0.4 + p.R * 0.4;
        gripWithThumb(pose, 'R', thumbFor(grip, 'R'));
        positionCableDHandle(eq, v(0, 0.2, 0.98), toTowerLocal(eq, pose.handR));
        break;
      }
      case 'band': {
        const band = eq.use('resistanceBand');
        gripWithThumb(pose, 'R', thumbFor(grip, 'R'));
        if (oneArm) {
          // Pinned under the foot, or under the knee when kneeling
          const pin = base === 'half_kneel' ? v(-0.2, 0.03, 0.06) : v(-0.21, 0.02, 0.14);
          positionBandBetween(band, [pin, pose.handR]);
        } else {
          gripWithThumb(pose, 'L', thumbFor(grip, 'L'));
          const foot = v(0.21, 0.02, 0.14);
          positionBandBetween(band, [pose.handL, foot, on('R', foot), pose.handR]);
        }
        break;
      }
      case 'plate': {
        const plate = eq.use('weightPlate').root;
        plate.position.set(0, pose.handL.y, pose.handL.z);
        for (const side of SIDES) {
          const at = pose[`hand${side}`].clone();
          plantHand(pose, side, at, on(side, v(1, 0, 0)), v(0, 1, 0));
        }
        break;
      }
      case 'sandbag': {
        const bag = eq.use('sandbag').root;
        bag.position.set(0, pose.handL.y + 0.125, pose.handL.z);
        for (const side of SIDES) {
          const at = pose[`hand${side}`].clone();
          plantHand(pose, side, at, v(0, -1, 0), on(side, v(0.35, 0, -0.94)));
        }
        break;
      }
    }
  }
}

function holdInverted(eq: EquipmentSet, base: PressBase, cycle01: number, phaseIndex: Phase) {
  const pose = makePressBase(eq, base);
  aimArm(pose, 'R', v(-0.12, 0.004 * breath(cycle01), 1), new THREE.Vector3(0, 1, 0));
  const s = shoulderAt(pose, 'R');
  pose.elbowPoleR.set(-0.05, -0.7, 0.7).normalize();
  if (pose.handR.distanceTo(s) > 0.5) pose.handR.lerp(s, 0.05);
  armAtSide(pose, 'L');
  holdBellInverted(pose, 'R', bellFor(eq, 'R', false));
  return { pose, phaseIndex, contraction01: 0.8, cycle01 };
}

/** Stands a mace or club straight up out of the fist, `choke` metres up its shaft. */
function holdTorch(pose: RigPose, side: Side, shaft: THREE.Object3D, choke: number) {
  shaft.position.copy(pose[`hand${side}`]).add(v(0, -choke, 0));
  shaft.quaternion.identity();
  gripWithThumb(pose, side, v(0, 1, 0));
}

/** Both arms long overhead, a taut band between the hands, widening and closing by 2 cm. */
function pulseBand(
  eq: EquipmentSet,
  base: PressBase,
  width: number,
  cycle01: number,
  phaseIndex: Phase,
) {
  const pose = makePressBase(eq, base);
  const pulse = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2 * 10);
  for (const side of SIDES) {
    pose[`shoulderLift${side}`] = 0.02;
    const at = lockedAbove(pose, side, width + 0.02 * pulse, pose.ribcage.z + 0.03);
    pose[`hand${side}`].copy(at);
    pose[`elbowPole${side}`].copy(on(side, v(0.4, -0.3, -0.85))).normalize();
    gripWithThumb(pose, side, v(0, 1, 0.1));
  }
  positionBandBetween(eq.use('resistanceBand'), [pose.handL, pose.handR]);
  return { pose, phaseIndex, contraction01: 0.75 + 0.1 * pulse, cycle01 };
}

/** Pushes a mace up and forward along its own shaft, ball leading, right hand behind the left. */
function pressSpear(
  eq: EquipmentSet,
  base: PressBase,
  press: number,
  cycle01: number,
  phaseIndex: Phase,
) {
  const pose = makePressBase(eq, base);
  const along = v(0, Math.sin(1.13), Math.cos(1.13));
  pose.shoulderLiftL = 0.03 * press;
  pose.shoulderProtractL = 0.02 * press;
  const s = shoulderAt(pose, 'L');
  const x = 0.09;
  const far = Math.sqrt(ARM_REACH ** 2 - (s.x - x) ** 2) - 0.004;
  const front = v(x, s.y, s.z).addScaledVector(along, far);
  front.addScaledVector(along, -0.3 * (1 - press));
  front.z += 0.14 * (1 - press);
  pose.handL.copy(front);
  pose.handR.copy(front).addScaledVector(along, -0.36);
  pose.elbowPoleL.set(0.75, -0.6, 0).normalize();
  pose.elbowPoleR.set(-0.75, -0.55, -0.3).normalize();
  const kit = showPressArmKit(eq.use('pressArmKit'), ['maceL']);
  kit.maceL.position.copy(pose.handR);
  kit.maceL.quaternion.setFromUnitVectors(v(0, 1, 0), along);
  gripWithThumb(pose, 'L', along);
  gripWithThumb(pose, 'R', along);
  return { pose, phaseIndex, contraction01: press, cycle01 };
}
