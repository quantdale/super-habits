import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  computeCurvedSpineMid,
  easeInOut,
  keyframes,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { holdRings } from '@/reboot/workout/studio3d/animations/builders/push/pushups';
import {
  ARM_REACH,
  breath,
  gripWithThumb,
  mix,
  mixV,
  on,
  plantHand,
  shoulderAt,
  SIDES,
  v,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

const SPINE = 0.44;
const LEG = 0.818;

/** A point (y, z) at `ra` from a and `rb` from b, on the upper or lower side of the line. */
function joint(a: THREE.Vector3, ra: number, b: THREE.Vector3, rb: number, upper = true) {
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const d = Math.min(Math.hypot(dy, dz), ra + rb);
  const along = (ra * ra - rb * rb + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, ra * ra - along * along)) * (upper ? 1 : -1);
  const uy = dy / Math.hypot(dy, dz);
  const uz = dz / Math.hypot(dy, dz);
  return v(0, a.y + uy * along + Math.abs(uz) * off, a.z + uz * along - uy * off * Math.sign(uz));
}

/** Trunk pose from the hips and chest. The head carries on along the spine. */
function trunk(pelvis: THREE.Vector3, ribcage: THREE.Vector3, facing = 1): RigPose {
  const along = ribcage.clone().sub(pelvis).normalize();
  const chest = v(0, -along.z, along.y).multiplyScalar(facing);
  return {
    pelvis,
    ribcage,
    head: ribcage.clone().addScaledVector(along, 0.2),
    torsoForward: chest,
    torsoRight: v(-facing, 0, 0),
    handL: v(0.25, 0.032, 0.24),
    handR: v(-0.25, 0.032, 0.24),
    footL: v(0.1, 0, 0),
    footR: v(-0.1, 0, 0),
    elbowPoleL: v(0.55, 0.35, -0.75).normalize(),
    elbowPoleR: v(-0.55, 0.35, -0.75).normalize(),
    kneePoleL: v(0, 0.2, 0.98),
    kneePoleR: v(0, 0.2, 0.98),
  };
}

const TOES_DOWN = v(0, -0.66, 0.75).normalize();

/** Plants the balls of the feet with the ankles at `ankle`. */
function plantToes(pose: RigPose, ankle: THREE.Vector3, stance: number, toes = TOES_DOWN) {
  const sole = ankle.clone().addScaledVector(v(0, toes.z, -toes.y), -RIG_DIMS.ankleHeight);
  for (const side of SIDES) {
    pose[`foot${side}`].copy(sole).setX(side === 'L' ? stance : -stance);
    pose[`footForward${side}`] = toes.clone();
  }
}

export type PikeSpec = {
  kind: 'pike';
  hands?: 'floor' | 'parallettes' | 'rings';
  feet?: 'floor' | 'box' | 'box_knees' | 'straddle';
  /** Holds the bottom position. */
  still?: boolean;
};

export function createPikeEvaluator({
  hands = 'floor',
  feet = 'floor',
  still,
}: PikeSpec): ExerciseEvaluator {
  const handY = { floor: 0.032, parallettes: 0.196, rings: 0.26 }[hands];
  const stance = feet === 'straddle' ? 0.44 : 0.12;
  const kneeling = feet === 'box_knees';
  const reach = kneeling ? RIG_DIMS.thigh : Math.sqrt(LEG ** 2 - Math.max(0, stance - 0.12) ** 2);
  const ankle = v(
    0,
    kneeling ? 0.585 : feet === 'box' ? 0.66 : 0.17,
    { floor: hands === 'floor' ? -0.58 : -0.48, box: -0.62, straddle: -0.34, box_knees: -0.13 }[
      feet
    ],
  );
  const handZ = 0.24;
  const width = hands === 'parallettes' ? 0.24 : hands === 'rings' ? 0.27 : 0.25;
  const top = v(0, handY + 0.535, feet === 'floor' ? handZ - 0.07 : handZ - 0.02);
  const low = v(
    0,
    handY + (hands === 'floor' ? 0.325 : 0.19),
    handZ + (hands === 'floor' ? 0.04 : 0.08),
  );

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    const down = still ? 1 - 0.015 * (1 + breath(cycle01)) : depth;
    const ribcage = mixV(top, low, down);
    // The path bows forward so the head clears the hands
    ribcage.z += Math.sin(down * Math.PI) * 0.03;
    const pelvis = joint(ankle, reach, ribcage, SPINE);
    const pose = trunk(pelvis, ribcage);
    if (kneeling) {
      // `ankle` is the knee here; the shins lie back along the box
      const thigh = ankle.clone().sub(pelvis);
      for (const side of SIDES) aimLeg(pose, side, thigh, v(0, 0.02, -1), v(0, -0.1, -1));
    } else plantToes(pose, ankle, stance);
    eq.floorMat.visible = true;
    for (const side of SIDES) {
      const at = on(side, v(width, handY, handZ));
      if (hands === 'floor') plantHand(pose, side, at, undefined, on(side, v(0.12, 0, 1)));
      else pose[`hand${side}`].copy(at);
      if (hands === 'parallettes') {
        pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      }
      if (feet === 'straddle') pose[`kneePole${side}`] = on(side, v(0.3, 0.2, 0.9)).normalize();
    }
    if (hands === 'parallettes') eq.use('parallettes').root.position.set(0, 0, handZ);
    if (hands === 'rings') holdRings(eq, pose, 1.2, handZ, 0.46);
    if (kneeling) eq.use('plyoBox').root.position.set(0, 0, ankle.z - 0.22);
    if (feet === 'box') eq.use('plyoBox').root.position.set(0, 0, ankle.z - 0.12);
    return { pose, phaseIndex, contraction01: still ? 0.9 : 0.35 + 0.65 * down, cycle01 };
  };
}

export type SwoopSpec = {
  kind: 'swoop';
  /** `over` flows straight back to the pike, `reverse` swoops back under the same arc. */
  back: 'over' | 'reverse';
  /** Keeps one leg lifted. */
  oneLeg?: boolean;
};

/** Chest position in time. `upper` keeps the hips above the ankle-to-chest line from here on. */
type Stop = { at: number; y: number; z: number; upper: boolean };

const PIKE: Omit<Stop, 'at'> = { y: 0.5, z: 0.05, upper: true };
const LOW: Omit<Stop, 'at'> = { y: 0.24, z: 0.2, upper: true };
const THROUGH: Omit<Stop, 'at'> = { y: 0.22, z: 0.45, upper: false };
const COBRA: Omit<Stop, 'at'> = { y: 0.55, z: 0.27, upper: false };
const PLANK: Omit<Stop, 'at'> = { y: 0.53, z: 0.4, upper: true };

const FLOW: Record<SwoopSpec['back'], readonly Stop[]> = {
  over: [
    { at: 0, ...PIKE },
    { at: 0.2, ...LOW },
    { at: 0.33, ...THROUGH },
    { at: 0.52, ...COBRA },
    { at: 0.6, ...COBRA },
    { at: 0.76, ...PLANK },
    { at: 1, ...PIKE },
  ],
  reverse: [
    { at: 0, ...PIKE },
    { at: 0.17, ...LOW },
    { at: 0.27, ...THROUGH },
    { at: 0.42, ...COBRA },
    { at: 0.5, ...COBRA },
    { at: 0.65, ...THROUGH, upper: true },
    { at: 0.76, ...LOW },
    { at: 0.95, ...PIKE },
    { at: 1, ...PIKE },
  ],
};

export function createSwoopEvaluator({ back, oneLeg }: SwoopSpec): ExerciseEvaluator {
  const stops = FLOW[back];
  const ankle = v(0, 0.17, -0.81);
  const stance = oneLeg ? 0.1 : 0.24;
  const curve = new THREE.CatmullRomCurve3(
    stops.map((s) => v(0, s.y, s.z)),
    false,
    'centripetal',
  );

  return ({ eq, cycle01 }) => {
    eq.floorMat.visible = true;
    let i = 0;
    while (i < stops.length - 2 && cycle01 >= stops[i + 1].at) i++;
    const part = (cycle01 - stops[i].at) / (stops[i + 1].at - stops[i].at);
    const rib = curve.getPoint((i + part) / (stops.length - 1));
    const pelvis = joint(ankle, LEG, rib, SPINE, stops[i].upper);
    // Straight arms limit how far the chest can travel from the hands
    for (let pass = 0; pass < 3; pass++) {
      const hand = v(0.25, 0.032, 0.3);
      const shoulder = shoulderAt(trunk(pelvis, rib), 'L');
      const over = shoulder.distanceTo(hand) - ARM_REACH;
      if (over <= 0) break;
      rib.addScaledVector(hand.sub(shoulder).setX(0).normalize(), over * 1.1);
      pelvis.copy(joint(ankle, LEG, rib, SPINE, stops[i].upper));
    }
    const pose = trunk(pelvis, rib);
    const open = THREE.MathUtils.clamp((rib.y - pelvis.y) / 0.34, 0, 1);
    pose.spineMid = computeCurvedSpineMid(pelvis, rib, pose.torsoForward, 0.055 * open);
    pose.headForward = pose.torsoForward
      .clone()
      .lerp(v(0, 0.15, 1), open)
      .normalize();
    plantToes(pose, ankle, stance);
    // Knees always give toward the front of the thighs
    const shin = pelvis.clone().sub(ankle).normalize();
    for (const side of SIDES) pose[`kneePole${side}`].set(0, -shin.z, shin.y);
    for (const side of SIDES) {
      plantHand(pose, side, on(side, v(0.25, 0.032, 0.3)), undefined, on(side, v(0.12, 0, 1)));
      pose[`elbowPole${side}`].copy(on(side, v(0.5, 0.45, -0.74))).normalize();
    }
    if (oneLeg) {
      // In line with the trunk in the pike, just clear of the floor in the cobra
      const high = easeInOut(THREE.MathUtils.clamp((pelvis.y - 0.16) / 0.6, 0, 1));
      const lifted = shin
        .clone()
        .negate()
        .applyAxisAngle(v(1, 0, 0), mix(0.16, 1.3, high));
      aimLeg(pose, 'R', lifted, lifted, v(0, lifted.y * 0.8 - 0.3, lifted.z).normalize());
    }
    const phaseIndex: Phase =
      back === 'over'
        ? cycle01 < 0.18
          ? 0
          : cycle01 < 0.36
            ? 1
            : cycle01 < 0.62
              ? 2
              : 3
        : cycle01 < 0.15
          ? 0
          : cycle01 < 0.3
            ? 1
            : cycle01 < 0.8
              ? 2
              : 3;
    return { pose, phaseIndex, contraction01: 0.45 + 0.5 * (1 - rib.y / 0.6), cycle01 };
  };
}

export type HandstandSpec = {
  kind: 'handstand';
  /** Which side of the body is on the wall. `tuck` balances on parallettes without one. */
  wall: 'back' | 'chest' | 'tuck';
  /**
   * `pull` peels the feet off the wall into a free balance, `save` drifts back toward the wall
   * from there and recovers, `kip` bends the knees at the bottom and drives up with them.
   */
  move?: 'hold' | 'press' | 'half' | 'shrug' | 'taps' | 'walk' | 'pull' | 'save' | 'kip';
  parallettes?: boolean;
};

const RIB_TOP = 0.543;
const WALL_FACE = -0.395;

export function createHandstandEvaluator({
  wall,
  move = 'hold',
  parallettes,
}: HandstandSpec): ExerciseEvaluator {
  if (move === 'walk') return wallWalk;
  const facing = wall === 'chest' ? -1 : 1;
  // Upside down, so the left hand is on the other side when the chest faces the viewer
  const sx = (side: Side) => (side === 'L' ? -facing : facing);
  const handY = parallettes ? 0.196 : 0.032;
  const handZ = wall === 'chest' ? -0.2 : wall === 'tuck' ? 0 : -0.12;
  const width = parallettes ? 0.24 : 0.25;
  const deepest = move === 'half' ? 0.11 : parallettes ? 0.35 : 0.2;

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    let drop = 0;
    let lift = 0.035;
    let shift = 0;
    let phase: Phase = phaseIndex;
    let tap: { side: Side; amount: number } | null = null;
    // How far the feet are off the wall, how far the shoulders lean in a save, and knee tuck
    let away = 0;
    let saveLean = 0;
    let tuck = 0;
    if (move === 'press' || move === 'half') {
      drop = deepest * depth;
      lift = 0.035 * (1 - depth);
    } else if (move === 'pull') {
      away = 0.13 * (1 - depth);
    } else if (move === 'save') {
      // Float off wall -> underbalance drift back onto palm heels -> shoulder-lean save -> re-stack
      away = keyframes(cycle01, [
        [0, 0.22],
        [0.14, 0.22],
        [0.42, 0.02],
        [0.54, 0.04],
        [0.82, 0.22],
      ]);
      saveLean = keyframes(cycle01, [
        [0, 0],
        [0.18, 0],
        [0.44, 0.55],
        [0.64, 1],
        [0.86, 0],
      ]);
      drop = 0.03 * saveLean;
      phase = cycle01 < 0.14 ? 0 : cycle01 < 0.45 ? 1 : cycle01 < 0.8 ? 2 : 3;
    } else if (move === 'kip') {
      const press = keyframes(cycle01, [
        [0, 0],
        [0.34, 1],
        [0.56, 1],
        [0.72, 0],
      ]);
      tuck = keyframes(cycle01, [
        [0, 0],
        [0.32, 0],
        [0.52, 1],
        [0.64, 0],
      ]);
      drop = deepest * press;
      lift = 0.035 * (1 - press);
      phase = cycle01 < 0.34 ? 0 : cycle01 < 0.54 ? 1 : cycle01 < 0.72 ? 2 : 3;
    } else if (move === 'shrug') {
      drop = 0.075 * depth;
      lift = 0.04 - 0.075 * depth;
    } else if (move === 'taps') {
      const half = (cycle01 * 2) % 1;
      const first = cycle01 < 0.5;
      const over = keyframes(half, [
        [0, 0],
        [0.32, 1],
        [0.8, 1],
        [1, 0],
      ]);
      // Weight goes to the left hand first, then the right hand taps
      shift = over * 0.1 * sx(first ? 'L' : 'R');
      tap = {
        side: first ? 'R' : 'L',
        amount: keyframes(half, [
          [0, 0],
          [0.36, 0],
          [0.54, 1],
          [0.62, 1],
          [0.78, 0],
        ]),
      };
      phase = first ? (half < 0.36 ? 0 : 1) : half < 0.36 ? 2 : 3;
    } else {
      drop = 0.003 * breath(cycle01);
    }

    const y = handY + RIB_TOP - drop;
    const curve = Math.sin(Math.min(1, drop / 0.2) * (Math.PI / 2));
    // The chest comes forward of the hands a little as the head goes down between them
    const rib = v(shift, y, handZ + facing * (0.01 + 0.03 * curve + 0.075 * saveLean));
    const pelvis = v(
      shift * 0.75,
      y + SPINE - 0.004,
      handZ + (wall === 'back' ? -0.045 : -0.02) + away * (move === 'save' ? 0.65 : 0.35),
    );
    const pose = trunk(pelvis, rib);
    const along = rib.clone().sub(pelvis).normalize();
    pose.torsoForward = v(0, -along.z, along.y).multiplyScalar(-facing);
    pose.torsoForward.z = facing * Math.abs(pose.torsoForward.z);
    pose.torsoRight = v(facing, 0, 0);
    pose.head = rib.clone().add(v(0, -0.19, facing * 0.02));
    pose.shoulderLiftL = lift;
    pose.shoulderLiftR = lift;

    if (wall === 'tuck') {
      eq.floorMat.visible = true;
      for (const side of SIDES) {
        const s = sx(side);
        aimLeg(pose, side, v(s * 0.06, -0.42, 0.9), v(0, 0.86, -0.5), v(0, 0.75, 0.66));
      }
    } else {
      eq.use('studioWall').root.visible = true;
      eq.floorMat.visible = true;
      const stance = move === 'taps' ? 0.17 : 0.09;
      for (const side of SIDES) {
        const s = sx(side);
        const toes = wall === 'back' ? v(0, 0.86, 0.5) : v(0, 0.75, -0.66);
        const ankle = v(
          s * stance + shift * 0.3,
          pelvis.y + mix(0.818, 0.5, tuck),
          WALL_FACE + (wall === 'back' ? 0.075 : 0.155) + away,
        );
        const instep = wall === 'back' ? v(0, -0.5, 0.86) : v(0, -0.66, -0.75);
        pose[`foot${side}`].copy(ankle).addScaledVector(instep, -RIG_DIMS.ankleHeight);
        pose[`footForward${side}`] = toes.normalize();
        pose[`kneePole${side}`].set(0, 0, facing);
      }
    }

    for (const side of SIDES) {
      const s = sx(side);
      const at = v(s * width, handY, handZ);
      pose[`elbowPole${side}`].set(s * 0.6, 0.25, facing * 0.75).normalize();
      if (parallettes) {
        pose[`hand${side}`].copy(at);
        gripWithThumb(pose, side, v(0, 0, -facing));
      } else {
        // Fingers point behind the body, as they do when kicking up; peel fingers slightly on palm-heel save
        const rock = 0.22 * saveLean;
        const normal = v(0, Math.cos(rock), -facing * Math.sin(rock));
        const fingers = v(-s * 0.12, Math.sin(rock), -facing * Math.cos(rock));
        plantHand(pose, side, at, normal, fingers);
      }
    }
    if (parallettes) eq.use('parallettes').root.position.set(0, 0, handZ);
    if (tap && tap.amount > 0) {
      const { side, amount } = tap;
      const s = sx(side);
      const touch = shoulderAt(pose, side).add(v(s * 0.03, 0.06, facing * 0.105));
      const hand = mixV(pose[`hand${side}`], touch, amount);
      hand.z += facing * 0.09 * Math.sin(amount * Math.PI);
      pose[`hand${side}`].copy(hand);
      pose[`handPalmNormal${side}`] = mixV(v(0, 1, 0), v(0, 0.1, facing), amount).normalize();
      pose[`handForward${side}`] = mixV(
        v(0, -0.2, -facing),
        v(-s * 0.35, 1, 0),
        amount,
      ).normalize();
      pose[`elbowPole${side}`].copy(
        mixV(v(s * 0.6, 0.25, facing * 0.75), v(s * 0.75, -0.55, facing * 0.3), amount),
      );
    }
    const hard = move === 'hold' ? 0.85 : move === 'taps' ? 0.6 + 0.35 * (tap?.amount ?? 0) : 0;
    return { pose, phaseIndex: phase, contraction01: hard || 0.4 + 0.6 * depth, cycle01 };
  };
}

/** One limb stepping along: planted for half of every step, moving for the other half. */
function step(progress: number, steps: number, offset: 0 | 0.5) {
  const x = progress * (steps + 0.5) + offset;
  const base = Math.floor(x);
  const spot = (n: number) => THREE.MathUtils.clamp((n - offset) / steps, 0, 1);
  const swing = THREE.MathUtils.clamp((x - base) * 2 - 1, 0, 1);
  const at = mix(spot(base), spot(base + 1), mix(swing, easeInOut(swing), 0.25));
  return { at, lift: spot(base) < spot(base + 1) ? Math.sin(swing * Math.PI) : 0 };
}

/** Down from the chest-to-wall stack to a plank with the feet on the wall, and back up. */
const wallWalk: ExerciseEvaluator = ({ eq, cycle01 }) => {
  eq.use('studioWall').root.visible = true;
  eq.floorMat.visible = true;
  const out = keyframes(cycle01, [
    [0, 0],
    [0.47, 1],
    [0.5, 1],
    [0.97, 0],
    [1, 0],
  ]);
  const body = (t: number) => {
    const rise = mix(1.42, -0.12, t);
    const chest = v(0, -Math.cos(rise), -Math.sin(rise));
    const line = v(0, Math.sin(rise), -Math.cos(rise));
    const ribY = mix(RIB_TOP + 0.032, 0.535, Math.min(1, t * 6)) - 0.015 * Math.sin(t * Math.PI);
    const ankleZ = WALL_FACE + mix(0.17, 0.085, t) + 0.03 * Math.sin(t * Math.PI);
    const rib = v(0, ribY, ankleZ + 1.25 * Math.cos(rise));
    return { rib, line, chest, ankleY: ribY + 1.24 * Math.sin(rise), ankleZ };
  };
  const now = body(out);
  const pelvis = now.rib.clone().addScaledVector(now.line, SPINE);
  const pose = trunk(pelvis, now.rib);
  pose.torsoForward = now.chest.clone();
  pose.torsoRight = v(-1, 0, 0);
  pose.head = now.rib.clone().addScaledVector(now.line, -0.2);
  pose.shoulderLiftL = pose.shoulderLiftR = 0.02 * (1 - out);
  const steps = 4;
  for (const side of SIDES) {
    const s = side === 'L' ? 1 : -1;
    const hand = step(out, steps, side === 'L' ? 0 : 0.5);
    const handZ = body(hand.at).rib.z + 0.012;
    plantHand(
      pose,
      side,
      v(s * 0.23 + 0, 0.032 + 0.07 * hand.lift, handZ),
      undefined,
      on(side, v(0.1, 0, 1)),
    );
    pose[`elbowPole${side}`].set(s * 0.7, 0.1, -0.7).normalize();
    // Short alternating steps on the wall: each foot leaves it in turn and the knee gives a little
    const stride = Math.sin(out * (steps + 0.5) * Math.PI * 2) * s;
    const ankle = v(
      s * 0.1,
      now.ankleY - 0.025 * (1 + stride),
      now.ankleZ + 0.035 * Math.max(0, stride) ** 2,
    );
    const toes = now.chest
      .clone()
      .lerp(v(0, now.line.y, now.line.z), 0.25 * (1 - out))
      .normalize();
    const instep = v(0, -toes.z, toes.y);
    if (instep.dot(now.line) > 0) instep.negate();
    pose[`foot${side}`].copy(ankle).addScaledVector(instep, -RIG_DIMS.ankleHeight);
    pose[`footForward${side}`] = toes;
    pose[`kneePole${side}`].copy(now.chest);
  }
  const phaseIndex: Phase = cycle01 < 0.24 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.92 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 0.6 + 0.35 * out, cycle01 };
};

export type ArmBalanceSpec = { kind: 'arm_balance'; shape: 'tuck_planche' | 'crow' };

export function createArmBalanceEvaluator({ shape }: ArmBalanceSpec): ExerciseEvaluator {
  return ({ eq, phaseIndex, cycle01 }) => {
    eq.floorMat.visible = true;
    const sway = 0.004 * breath(cycle01);
    const pose = shape === 'tuck_planche' ? tuckPlanche(eq, sway) : crow(sway);
    return { pose, phaseIndex, contraction01: 0.85, cycle01 };
  };
}

/** Straight arms leaning forward over the bars, hips level with the shoulders, knees to the chest. */
function tuckPlanche(eq: EquipmentSet, sway: number): RigPose {
  const rib = v(0, 0.735 + sway, 0.18);
  const pelvis = v(0, 0.74 + sway, -0.25);
  const pose = trunk(pelvis, rib);
  pose.spineMid = computeCurvedSpineMid(pelvis, rib, pose.torsoForward, -0.06);
  pose.headForward = v(0, -0.75, 0.66);
  pose.shoulderProtractL = pose.shoulderProtractR = 0.04;
  eq.use('parallettes').root.position.set(0, 0, 0);
  for (const side of SIDES) {
    pose[`hand${side}`].copy(on(side, v(0.24, 0.196, 0)));
    pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
    pose[`elbowPole${side}`].copy(on(side, v(0.3, 0.2, -0.93))).normalize();
    aimLeg(pose, side, on(side, v(-0.03, -0.5, 0.86)), v(0, -0.06, -1), v(0, 0.1, -1));
  }
  return pose;
}

/** Knees resting on the backs of the bent upper arms, toes off the floor. */
function crow(sway: number): RigPose {
  const rib = v(0, 0.44 + sway, 0.19);
  const pelvis = v(0, 0.72 + sway, -0.14);
  const pose = trunk(pelvis, rib);
  pose.spineMid = computeCurvedSpineMid(pelvis, rib, pose.torsoForward, -0.07);
  pose.head = rib.clone().add(v(0, -0.02, 0.2));
  pose.headForward = v(0, -0.6, 0.8);
  pose.shoulderProtractL = pose.shoulderProtractR = 0.03;
  for (const side of SIDES) {
    plantHand(pose, side, on(side, v(0.22, 0.032, 0.03)), undefined, on(side, v(0.12, 0, 1)));
    pose[`elbowPole${side}`].copy(on(side, v(0.42, 0.1, -0.9))).normalize();
    const hip = on(side, v(0.098, 0.72, -0.14));
    const knee = on(side, v(0.285, 0.375, 0.005));
    aimLeg(
      pose,
      side,
      knee.sub(hip),
      on(side, v(-0.52, 0.0, -0.85)),
      on(side, v(-0.2, -0.35, -0.9)),
    );
  }
  return pose;
}
