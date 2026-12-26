import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimLeg,
  easeInOut,
  keyframes,
  positionSegmentBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ARM_REACH,
  breath,
  handOnHip,
  layStrands,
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

type HandSurface = 'floor' | 'parallettes' | 'blocks' | 'box' | 'bar' | 'rings' | 'wall';

export type PushUpSpec = {
  kind: 'pushup';
  hands?: HandSurface;
  feet?: 'floor' | 'box' | 'knees';
  move?:
    | 'press'
    | 'typewriter'
    | 'archer'
    | 'spiderman'
    | 'one_leg'
    | 'fly'
    /** Wide fly down, hands back in at the bottom, press up. */
    | 'fly_press'
    /** Straight arms; only the shoulder blades move. */
    | 'plus'
    | 'forearms'
    | 'skull'
    | 'lean';
  /** Half the distance between the hands, in metres. */
  width?: number;
  /** Right hand forward and left hand back by this much. */
  stagger?: number;
  /** How far the shoulders lean past the hands, in metres. */
  forward?: number;
  tucked?: boolean;
  flared?: boolean;
  /** Fingers turned out, from 0 (forward) to 1 (straight to the side). */
  turned?: number;
  fists?: boolean;
  /** One hand on a medicine ball. */
  ball?: boolean;
  /** Band across the upper back, pinned under the palms. */
  band?: boolean;
  /** Rings turned out at the top. */
  turnOut?: boolean;
  hold?: 'top' | 'mid' | 'bottom';
  /** Hands glide on floor discs. */
  sliders?: boolean;
  /** Archer with both hands planted wide: the body travels instead of the hands. */
  planted?: boolean;
  /** Turns the chest toward the bent arm at the bottom of an archer. */
  twist?: boolean;
  /** Height of the rings, in metres. */
  ringY?: number;
  /** The forward (right) ring hangs this much higher. */
  rise?: number;
  /** Only the right hand pushes; the left rests on the hip. */
  oneArm?: boolean;
};

/** Ankle to the `ribcage` point when the body is one straight line. */
const BODY = 1.265;
const KNEE_BODY = 0.44 + RIG_DIMS.thigh;
export const BAR_HEIGHT = 0.92;

type Line = {
  /** Point the body turns about: ankles, or knees when kneeling. */
  pivot: THREE.Vector3;
  length: number;
  knees: boolean;
  footL: THREE.Vector3;
  footR: THREE.Vector3;
  footForward: THREE.Vector3;
};

export function makeLine(feet: PushUpSpec['feet'], stance = 0.11, standing = false): Line {
  if (feet === 'knees') {
    return {
      pivot: v(0, 0.085, -0.42),
      length: KNEE_BODY,
      knees: true,
      footL: v(0.09, 0.3, -0.77),
      footR: v(-0.09, 0.3, -0.77),
      footForward: v(0, 0.42, -0.9).normalize(),
    };
  }
  const y = feet === 'box' ? 0.51 : standing ? 0 : 0.012;
  const pivot = standing ? v(0, 0.075, -0.6) : v(0, y + 0.165, -0.84);
  const forward = standing ? v(0, -0.12, 1).normalize() : v(0, -0.85, 0.52).normalize();
  const instep = standing ? v(0, 1, 0.12).normalize() : v(0, 0.52, 0.85).normalize();
  const sole = pivot.clone().addScaledVector(instep, -RIG_DIMS.ankleHeight);
  return {
    pivot,
    length: BODY,
    knees: false,
    footL: sole.clone().setX(stance),
    footR: sole.clone().setX(-stance),
    footForward: forward,
  };
}

/** A straight body turned `angle` up from the floor about the feet or knees. */
export function plankPose(line: Line, angle: number, shiftX = 0, protract = 0, roll = 0): RigPose {
  const along = v(0, Math.sin(angle), Math.cos(angle));
  const chest = v(0, -along.z, along.y);
  // Sliding sideways swings the body about the feet instead of stretching it
  const length = Math.sqrt(line.length ** 2 - shiftX ** 2);
  const ribcage = line.pivot.clone().addScaledVector(along, length);
  const pelvis = ribcage.clone().addScaledVector(along, -0.44);
  ribcage.x = shiftX;
  pelvis.x = shiftX * 0.62;
  const pose: RigPose = {
    pelvis,
    ribcage,
    head: ribcage.clone().addScaledVector(along, 0.2),
    torsoForward: chest.clone().applyAxisAngle(along, roll),
    torsoRight: v(-1, 0, 0).applyAxisAngle(along, roll),
    shoulderProtractL: protract,
    shoulderProtractR: protract,
    handL: v(0.28, 0.032, 0.4),
    handR: v(-0.28, 0.032, 0.4),
    footL: line.footL.clone(),
    footR: line.footR.clone(),
    footForwardL: line.footForward.clone(),
    footForwardR: line.footForward.clone(),
    elbowPoleL: v(0.55, 0.55, -0.62).normalize(),
    elbowPoleR: v(-0.55, 0.55, -0.62).normalize(),
    kneePoleL: chest.clone(),
    kneePoleR: chest.clone(),
  };
  if (line.knees) {
    const shin = v(0, 0.42, -0.9);
    for (const side of SIDES) {
      aimLeg(pose, side, along.clone().negate(), shin, v(0, 0.25, -0.97));
    }
  }
  return pose;
}

/** Steepest body angle at which both straight arms still reach their hands. */
export function lockoutAngle(
  line: Line,
  hands: { L: THREE.Vector3; R: THREE.Vector3 },
  from: number,
  protract = 0,
  roll = 0,
) {
  let angle = from;
  while (angle < 1.5) {
    const pose = plankPose(line, angle + 0.004, 0, protract, roll);
    if (SIDES.some((s) => shoulderAt(pose, s).distanceTo(hands[s]) > ARM_REACH)) break;
    angle += 0.004;
  }
  return angle;
}

const SURFACE: Record<HandSurface, number> = {
  floor: 0.032,
  parallettes: 0.196,
  blocks: 0.13,
  box: 0.52,
  bar: BAR_HEIGHT,
  rings: 0.26,
  wall: 1.2,
};

const pivotAngle = (line: Line, ribY: number) =>
  Math.asin(THREE.MathUtils.clamp((ribY - line.pivot.y) / line.length, -0.2, 0.99));

export function createPushUpEvaluator(spec: PushUpSpec): ExerciseEvaluator {
  const { hands: surface = 'floor', move = 'press', feet = 'floor' } = spec;
  const y = (spec.ringY ?? SURFACE[surface]) + (spec.fists ? 0.03 : 0) + (spec.sliders ? 0.013 : 0);
  const line = makeLine(feet, move === 'typewriter' ? 0.16 : 0.11, surface === 'wall');
  const deep = surface === 'parallettes' || surface === 'blocks' || surface === 'rings';
  const width =
    spec.width ??
    (surface === 'parallettes' ? 0.24 : move === 'typewriter' ? 0.46 : spec.tucked ? 0.15 : 0.28);
  const flyWidth = surface === 'rings' ? 0.62 : 0.67;
  const travel = surface === 'rings' ? 0.15 : 0.25;
  const stagger = spec.stagger ?? 0;
  const forward = spec.forward ?? (spec.tucked ? 0.05 : 0);

  // Lowest chest height the surface allows
  const low =
    surface === 'wall'
      ? 0
      : move === 'forearms'
        ? ({ floor: 0.34, parallettes: 0.4, box: 0.84 }[surface as string] ?? 0.34)
        : move === 'skull'
          ? y - (surface === 'box' ? 0.2 : 0.27)
          : spec.ball
            ? 0.215
            : deep
              ? surface === 'rings'
                ? (spec.ringY ?? 0.26) + (move === 'typewriter' ? 0.09 : -0.04)
                : 0.185
              : y + (surface === 'box' ? 0.165 : 0.135);
  let angleLow = surface === 'wall' ? 1.12 : pivotAngle(line, low);
  const topY = y + Math.sqrt(Math.max(0.01, 0.51 ** 2 - forward ** 2 - (width - 0.196) ** 2));
  let handZ =
    line.pivot.z + line.length * Math.cos(pivotAngle(line, Math.min(topY, 1.2))) - forward;
  if (surface === 'wall') handZ = line.pivot.z + line.length * Math.cos(1.33) + 0.5;
  if (move === 'forearms') {
    handZ = line.pivot.z + line.length * Math.cos(angleLow) + 0.25;
  }
  if (move === 'skull')
    handZ = line.pivot.z + line.length * Math.cos(0.72) + (surface === 'box' ? 0.58 : 0.52);
  const base = {
    L: v(width, y, handZ - stagger),
    R: v(-width, spec.ball ? 0.296 : y + (spec.rise ?? 0), handZ + stagger),
  };
  const topProtract = spec.hold === 'top' ? 0.045 : 0.015;
  // The shoulder over the ball rides higher
  const roll = spec.ball ? -0.3 : 0;
  // Ring hands come in under the shoulders at the top
  const topWidth = move === 'archer' && !spec.planted ? 0.28 : Math.min(width, 0.28);
  const topHands =
    surface === 'rings'
      ? { L: base.L.clone().setX(topWidth), R: base.R.clone().setX(-topWidth) }
      : base;
  const angleTop = lockoutAngle(line, topHands, angleLow, topProtract, roll);
  if (spec.hold === 'bottom') angleLow += 0.03;
  if (spec.hold === 'mid') angleLow = mix(angleLow, angleTop, 0.32);

  return ({ eq, depth, phaseIndex, cycle01 }) => {
    let down = depth;
    let phase: Phase = phaseIndex;
    let shiftX = 0;
    let legLift = 0;
    let turn = 0;
    let legSide: Side = 'R';
    const at = { L: base.L.clone(), R: base.R.clone() };

    if (spec.hold) down = spec.hold === 'top' ? 0 : 1 + 0.012 * breath(cycle01);
    if (move === 'lean') down = 0;
    if (move === 'typewriter') {
      down = keyframes(cycle01, [
        [0, 0],
        [0.2, 1],
        [0.84, 1],
        [1, 0],
      ]);
      shiftX = keyframes(cycle01, [
        [0, 0],
        [0.2, 0],
        [0.4, travel],
        [0.46, travel],
        [0.7, -travel],
        [0.76, -travel],
        [0.86, 0],
      ]);
      if (surface === 'rings') {
        // The rings drift apart on the way down
        at.L.x = mix(topWidth, width, down);
        at.R.x = -at.L.x;
      }
      phase = cycle01 < 0.2 ? 0 : cycle01 < 0.46 ? 1 : cycle01 < 0.76 ? 2 : 3;
    }
    if (move === 'archer' || move === 'spiderman') {
      // One full loop is a rep to each side
      const rep = (cycle01 * 2) % 1;
      down = keyframes(rep, [
        [0, 0],
        [0.4, 1],
        [0.5, 1],
        [0.86, 0],
      ]);
      phase = rep < 0.38 ? 0 : rep < 0.52 ? 1 : rep < 0.86 ? 2 : 3;
      legSide = cycle01 < 0.5 ? 'R' : 'L';
      if (move === 'archer') {
        const s = legSide === 'L' ? 1 : -1;
        if (spec.planted) {
          shiftX = s * (surface === 'parallettes' ? 0.17 : 0.2) * down;
          turn = spec.twist ? s * 0.42 * down : 0;
        } else {
          shiftX = s * 0.05 * down;
          at[legSide].x = s * mix(topWidth, 0.32, down);
          const other: Side = legSide === 'L' ? 'R' : 'L';
          at[other].x = -s * mix(topWidth, 0.6, down);
        }
      } else {
        legLift = down;
      }
    }
    if (move === 'fly') {
      at.L.x = mix(0.2, spec.sliders ? flyWidth : 0.6, down);
      at.R.x = -at.L.x;
    } else if (move === 'fly_press') {
      const open = keyframes(cycle01, [
        [0, 0],
        [0.44, 1],
        [0.48, 1],
        [0.62, 0],
      ]);
      down = keyframes(cycle01, [
        [0, 0],
        [0.44, 1],
        [0.62, 1],
        [0.88, 0],
      ]);
      at.L.x = mix(0.24, flyWidth, open);
      at.R.x = -at.L.x;
      phase = cycle01 < 0.46 ? 0 : cycle01 < 0.62 ? 1 : cycle01 < 0.88 ? 2 : 3;
    } else if (surface === 'rings' && move === 'press') {
      const open = width + (spec.flared ? 0.13 : 0.06);
      at.L.x = mix(topWidth, open, down);
      at.R.x = -at.L.x;
    }

    const protract =
      move === 'plus' ? mix(0.055, -0.045, down) : mix(topProtract, -0.01, Math.min(1, down));
    let angle = mix(angleTop, angleLow, down);
    if (move === 'fly' || move === 'plus' || (move === 'fly_press' && cycle01 < 0.62)) {
      angle = lockoutAngle(line, at, angleLow, protract);
      // The chest keeps sinking to its hover while the hands come back in
      if (move === 'fly_press' && cycle01 > 0.46) angle = flyToHover(cycle01);
    }
    const pose = plankPose(line, angle, shiftX, protract, roll * (1 - down) + turn);

    if (move === 'one_leg') liftLeg(pose, 'R', angle);
    if (legLift > 0) driveKnee(pose, legSide, angle, legLift);
    placeHands(eq, pose, at, down);
    mount(eq, pose, at, down);
    return {
      pose,
      phaseIndex: phase,
      contraction01: spec.hold || move === 'lean' ? 0.85 : 0.35 + 0.65 * down,
      cycle01,
    };
  };

  function flyToHover(cycle01: number) {
    const wide = { L: base.L.clone().setX(flyWidth), R: base.R.clone().setX(-flyWidth) };
    const open = lockoutAngle(line, wide, angleLow, -0.01);
    return mix(open, angleLow, easeInOut(Math.min(1, (cycle01 - 0.46) / 0.1)));
  }

  function placeHands(
    eq: EquipmentSet,
    pose: RigPose,
    at: { L: THREE.Vector3; R: THREE.Vector3 },
    down: number,
  ) {
    const turned = (spec.turned ?? 0.12) * (Math.PI / 2);
    const pole =
      move === 'skull'
        ? v(0.18, -0.95, 0.25)
        : move === 'forearms'
          ? v(0.08, -0.9, -0.42)
          : spec.tucked || surface === 'parallettes'
            ? v(0.22, 0.5, -0.84)
            : spec.flared || width > 0.38
              ? v(0.85, 0.45, -0.3)
              : surface === 'wall'
                ? v(0.72, -0.6, -0.35)
                : v(0.55, 0.55, -0.62);
    for (const side of SIDES) {
      pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
      if (surface === 'wall') {
        plantHand(pose, side, at[side], v(0, 0, -1), on(side, v(0.12, 1, 0)));
      } else if (surface === 'parallettes') {
        pose[`hand${side}`].copy(at[side]);
        pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      } else if (surface === 'bar') {
        pose[`hand${side}`].copy(at[side]);
        pose[`handGripAxis${side}`] = v(1, 0, 0);
      } else if (surface === 'rings') {
        pose[`hand${side}`].copy(at[side]);
      } else if (spec.fists) {
        // Knuckles down, thumbs forward
        pose[`hand${side}`].copy(at[side]).setY(y);
        pose[`handPosture${side}`] = 'fist';
        pose[`handGripAxis${side}`] = v(0, 0, side === 'L' ? -1 : 1);
      } else {
        plantHand(
          pose,
          side,
          at[side],
          spec.ball && side === 'R' ? v(-0.12, 1, 0) : v(0, 1, 0),
          on(side, v(Math.sin(turned), 0, Math.cos(turned))),
        );
      }
    }
    if (spec.oneArm) handOnHip(pose, 'L');
    if (surface === 'rings') {
      // 0 palms back, a quarter turn palms in, more than that turned out
      const neutral = Math.PI / 2;
      const top = spec.turnOut ? 2.35 : neutral;
      const bottom = spec.flared ? 0.25 : neutral;
      const turn = easeInOut(Math.min(1, spec.flared ? down * 5 : down));
      // The strap over a bent arm hangs straighter, clear of the elbow
      const tilt = (s: number) =>
        0.46 - 0.4 * THREE.MathUtils.clamp((pose.ribcage.x * s) / 0.25, 0, 1);
      const lean = move === 'typewriter' ? { L: tilt(1), R: tilt(-1) } : spec.flared ? 0.62 : 0.46;
      holdRings(eq, pose, mix(top, bottom, turn), handZ, lean);
    }
  }

  function mount(
    eq: EquipmentSet,
    pose: RigPose,
    at: { L: THREE.Vector3; R: THREE.Vector3 },
    _down: number,
  ) {
    if (surface !== 'wall' && surface !== 'bar') eq.floorMat.visible = true;
    if (feet === 'box') {
      eq.use('plyoBox').root.position.set(0, 0, line.pivot.z - 0.13);
    }
    if (surface === 'parallettes') {
      const bars = eq.use('parallettes').root;
      bars.position.set(0, 0, handZ);
      bars.scale.set(width / 0.24, 1, 1);
    } else if (surface === 'blocks') {
      const kit = showPressKit(eq.use('pressKit'), ['blocks']);
      kit.blockL.position.set(at.L.x, 0, at.L.z);
      kit.blockR.position.set(at.R.x, 0, at.R.z);
    } else if (surface === 'box') {
      eq.use('plyoBox').root.position.set(0, 0, handZ + (move === 'skull' ? 0.27 : 0.2));
    } else if (surface === 'bar') {
      const kit = showPressKit(eq.use('pressKit'), ['barStand']);
      kit.barStand.position.set(0, 0, handZ);
      kit.lowBar.position.y = y;
    } else if (surface === 'wall') {
      const wall = eq.use('studioWall').root;
      wall.rotation.y = Math.PI;
      wall.position.set(0, 0, handZ + 0.012 - 0.395);
    }
    if (spec.sliders) {
      const sliders = eq.use('floorSliders');
      sliders.discL.visible = true;
      sliders.discR.visible = true;
      sliders.discL.position.set(at.L.x, 0.012, at.L.z);
      sliders.discR.position.set(at.R.x, 0.012, at.R.z);
    }
    if (spec.ball) eq.use('medicineBall').root.position.set(at.R.x, 0.145, at.R.z);
    if (spec.band) {
      const back = pose.ribcage.clone().addScaledVector(pose.torsoForward, -0.125);
      const edge = (side: Side) => back.clone().add(on(side, v(0.2, 0, 0)));
      layStrands(eq.use('resistanceBand').segments, [
        [pose.handL, edge('L')],
        [edge('L'), edge('R')],
        [edge('R'), pose.handR],
      ]);
    }
  }
}

/**
 * Hangs the rings from the gantry above (z) and turns both hands with them. The arms push the
 * straps outward, so each ring leans away from the body a little.
 */
export function holdRings(
  eq: EquipmentSet,
  pose: RigPose,
  yaw: number,
  z: number,
  lean: number | Record<Side, number> = 0.46,
) {
  const rings = eq.use('gymRings');
  rings.root.position.set(0, 0, z);
  for (const side of SIDES) {
    const s = side === 'L' ? 1 : -1;
    const grip = pose[`hand${side}`].clone().setZ(pose[`hand${side}`].z - z);
    const tilt = new THREE.Quaternion().setFromAxisAngle(
      v(0, 0, 1),
      -s * (typeof lean === 'number' ? lean : lean[side]),
    );
    const ring = rings[`ring${side}`];
    ring.position.copy(grip);
    ring.quaternion
      .copy(tilt)
      .multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), s * yaw));
    const top = grip.clone().add(v(0, 0.21, 0).applyQuaternion(tilt));
    positionSegmentBetween(rings[`strap${side}`], v(top.x + s * 0.06, 2.34, 0), top);
    pose[`handGripAxis${side}`] = v(Math.cos(yaw), 0, -s * Math.sin(yaw));
  }
}

/** Raises one straight leg a little off the floor. */
function liftLeg(pose: RigPose, side: Side, angle: number) {
  const back = v(0, -Math.sin(angle) + 0.2, -Math.cos(angle)).normalize();
  aimLeg(pose, side, back, back, v(0, -0.6, -0.8));
}

/** Sweeps a knee out to the side and up to the elbow. */
function driveKnee(pose: RigPose, side: Side, angle: number, amount: number) {
  const back = v(0, -Math.sin(angle), -Math.cos(angle));
  const thigh = mixV(back, on(side, v(1.15, 0.12, 0.32)), amount).normalize();
  const shin = mixV(back, on(side, v(-0.12, -0.02, -1)), amount).normalize();
  aimLeg(pose, side, thigh, shin, mixV(v(0, -0.85, 0.52), on(side, v(0.5, 0, -0.8)), amount));
  // The leg starts straight, so ease the knee from pointing down to pointing out
  pose[`kneePole${side}`].lerpVectors(
    pose.torsoForward,
    on(side, v(1, 0.25, 0.3)).normalize(),
    Math.min(1, amount * 2),
  );
}

export type PlyoPushUpSpec = {
  kind: 'plyo_pushup';
  style:
    | 'box'
    | 'depth_drop'
    | 'ball_cross'
    | 'box_switch'
    | 'wide_narrow'
    | 'superman'
    | 'band'
    | 'chest_tap'
    | 'stagger_switch'
    | 'lateral_hop'
    | 'dead_stop';
};

/** Lower, load, launch, fly and land for one rep starting and ending at lockout. */
function flightWaves(rep: number) {
  const down = keyframes(rep, [
    [0, 0.18],
    [0.27, 1],
    [0.34, 1],
    [0.46, 0],
    [0.9, 0],
    [1, 0.18],
  ]);
  const air = rep > 0.46 && rep < 0.9 ? Math.sin(((rep - 0.46) / 0.44) * Math.PI) : 0;
  const cross = easeInOut(THREE.MathUtils.clamp((rep - 0.5) / 0.36, 0, 1));
  return { down, air, cross };
}

/** Rests the chest on the mat for a moment before launching without any bounce. */
function deadStopWaves(rep: number) {
  const down = keyframes(rep, [
    [0, 0],
    [0.24, 1],
    [0.56, 1],
    [0.66, 0],
  ]);
  const air = rep > 0.66 && rep < 0.92 ? Math.sin(((rep - 0.66) / 0.26) * Math.PI) : 0;
  return { down, air, cross: 0 };
}

function flightPhase(style: PlyoPushUpSpec['style'], rep: number, cycle01: number): Phase {
  // Wide to narrow names both halves of the pair, the others name one rep
  if (style === 'wide_narrow')
    return cycle01 < 0.18 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.68 ? 2 : 3;
  if (style === 'dead_stop') return rep < 0.24 ? 0 : rep < 0.56 ? 1 : rep < 0.8 ? 2 : 3;
  const launchNamed = style === 'superman' || style === 'box_switch';
  const loaded = launchNamed ? 0.34 : 0.27;
  const launched = launchNamed ? 0.5 : 0.36;
  return rep < loaded ? 0 : rep < launched ? 1 : rep < 0.84 ? 2 : 3;
}

export function createPlyoPushUpEvaluator({ style }: PlyoPushUpSpec): ExerciseEvaluator {
  const onBox = style === 'box';
  const line = makeLine('floor', 0.13);
  const y = onBox ? SURFACE.box : SURFACE.floor;
  const lowAngle = pivotAngle(
    line,
    style === 'dead_stop'
      ? 0.145
      : style === 'ball_cross'
        ? 0.37
        : style === 'box_switch'
          ? 0.25
          : y + (onBox ? 0.165 : 0.14),
  );
  const handZ = line.pivot.z + line.length * Math.cos(pivotAngle(line, y + 0.5));
  const spot = (x: number, height = y) => v(x, height, handZ);
  // Hands at the start of a rep and where they land
  const pairs: Record<PlyoPushUpSpec['style'], readonly [Hands, Hands]> = {
    box: [pair(spot(0.27), spot(-0.27)), pair(spot(0.27), spot(-0.27))],
    superman: [pair(spot(0.27), spot(-0.27)), pair(spot(0.27), spot(-0.27))],
    band: [pair(spot(0.27), spot(-0.27)), pair(spot(0.27), spot(-0.27))],
    chest_tap: [pair(spot(0.27), spot(-0.27)), pair(spot(0.27), spot(-0.27))],
    dead_stop: [pair(spot(0.27), spot(-0.27)), pair(spot(0.27), spot(-0.27))],
    lateral_hop: [pair(spot(0.42), spot(-0.12)), pair(spot(0.12), spot(-0.42))],
    stagger_switch: [
      pair(spot(0.26).setZ(handZ + 0.1), spot(-0.26).setZ(handZ - 0.12)),
      pair(spot(0.26).setZ(handZ - 0.12), spot(-0.26).setZ(handZ + 0.1)),
    ],
    wide_narrow: [pair(spot(0.42), spot(-0.42)), pair(spot(0.13), spot(-0.13))],
    depth_drop: [pair(spot(0.2), spot(-0.2)), pair(spot(0.43, 0.13), spot(-0.43, 0.13))],
    ball_cross: [pair(spot(0, 0.3), spot(-0.5)), pair(spot(0.5), spot(0, 0.3))],
    box_switch: [pair(spot(0, 0.13), spot(-0.5)), pair(spot(0.5), spot(0, 0.13))],
  };
  const [first, second] = pairs[style];
  const hop = style === 'lateral_hop';
  const twoReps =
    style === 'wide_narrow' ||
    style === 'ball_cross' ||
    style === 'box_switch' ||
    style === 'stagger_switch' ||
    hop;
  const sideways = style === 'ball_cross' || style === 'box_switch';
  const height = { superman: 0.3, box: 0.14, band: 0.2, chest_tap: 0.3 }[style as string] ?? 0.13;
  const topFor = (at: Hands, shiftX: number) => {
    const moved = pair(at.L.clone().setX(at.L.x - shiftX), at.R.clone().setX(at.R.x - shiftX));
    return lockoutAngle(line, moved, lowAngle, 0.015);
  };
  const tops = hop
    ? ([topFor(first, 0.15), topFor(second, -0.15)] as const)
    : ([topFor(first, sideways ? -0.25 : 0), topFor(second, sideways ? 0.25 : 0)] as const);

  return ({ eq, cycle01 }) => {
    if (style === 'depth_drop') return depthDrop(eq, cycle01);
    const rep = twoReps ? (cycle01 * 2) % 1 : cycle01;
    const back = twoReps && cycle01 >= 0.5;
    const { down, air, cross } = style === 'dead_stop' ? deadStopWaves(rep) : flightWaves(rep);
    const phase = flightPhase(style, rep, cycle01);
    const from = back ? second : first;
    const to = back ? first : second;
    const topAngle = mix(tops[back ? 1 : 0], tops[back ? 0 : 1], cross);
    const shift = sideways ? mix(back ? 0.25 : -0.25, back ? -0.25 : 0.25, cross) : 0;
    const angle = mix(topAngle, lowAngle, down) + air * height * 0.62;
    const pose = plankPose(line, angle, shift, 0.015);
    if (hop) {
      // The whole plank travels, feet included
      const x = mix(back ? -0.15 : 0.15, back ? 0.15 : -0.15, cross);
      for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.footL, pose.footR]) p.x += x;
      pose.footL.y += air * 0.035;
      pose.footR.y += air * 0.035;
    }
    for (const side of SIDES) {
      const at = mixV(from[side], to[side], cross);
      at.y = mix(from[side].y, to[side].y, cross) + air * (style === 'superman' ? 0.42 : 0.17);
      if (style === 'superman') {
        // Both arms shoot out ahead at the top of the flight
        const reach = shoulderAt(pose, side).add(on(side, v(0.03, 0.02, 0.5)));
        at.lerp(reach, easeInOut(Math.min(1, air * 1.1)));
      }
      const tap = style === 'chest_tap' ? easeInOut(Math.min(1, Math.max(0, air * 1.5 - 0.3))) : 0;
      if (tap > 0) {
        // Both palms come in to the chest at the top of the flight
        const touch = pose.ribcage
          .clone()
          .addScaledVector(pose.torsoForward, 0.15)
          .add(on(side, v(0.06, 0, 0)));
        at.lerp(touch, tap);
      }
      const relaxed = Math.min(1, air * 2);
      plantHand(
        pose,
        side,
        at,
        v(0, 1, 0),
        style === 'superman'
          ? v(0, 0, 1)
          : mixV(v(0, -0.45 * relaxed, 1), on(side, v(-1, 0, 0.35)), tap),
      );
      if (tap > 0) {
        const normal = v(0, 1, 0).addScaledVector(pose.torsoForward, tap * 0.01);
        pose[`handPalmNormal${side}`] = normal.normalize();
      }
      pose[`elbowPole${side}`].copy(on(side, v(0.6, 0.5, -0.6))).normalize();
    }
    mount(eq, pose);
    return { pose, phaseIndex: phase, contraction01: Math.max(down, air * 0.6), cycle01 };
  };

  /** Off the blocks, catch on the floor, and straight back up. */
  function depthDrop(eq: EquipmentSet, cycle01: number) {
    const drop = easeInOut(THREE.MathUtils.clamp((cycle01 - 0.06) / 0.14, 0, 1));
    const rise = easeInOut(THREE.MathUtils.clamp((cycle01 - 0.48) / 0.22, 0, 1));
    const down = keyframes(cycle01, [
      [0, 0],
      [0.18, 0.15],
      [0.32, 1],
      [0.36, 1],
      [0.48, 0],
      [0.72, 0.12],
      [0.8, 0],
    ]);
    const hop = (start: number, end: number) =>
      cycle01 > start && cycle01 < end
        ? Math.sin(((cycle01 - start) / (end - start)) * Math.PI)
        : 0;
    const air = Math.max(0.4 * hop(0.06, 0.2), hop(0.48, 0.7));
    const onBlocks = 1 - drop + rise;
    const angle =
      mix(mix(tops[0], tops[1], onBlocks), lowAngle, down * (1 - onBlocks * 0.6)) + air * 0.1;
    const pose = plankPose(line, angle, 0, 0.015);
    for (const side of SIDES) {
      const at = mixV(first[side], second[side], onBlocks);
      at.y += air * 0.13;
      plantHand(pose, side, at);
      pose[`elbowPole${side}`].copy(on(side, v(0.2, 0.5, -0.84))).normalize();
    }
    mount(eq, pose);
    const phase: Phase = cycle01 < 0.18 ? 0 : cycle01 < 0.36 ? 1 : cycle01 < 0.68 ? 2 : 3;
    return { pose, phaseIndex: phase, contraction01: Math.max(down, air), cycle01 };
  }

  function mount(eq: EquipmentSet, pose: RigPose) {
    eq.floorMat.visible = true;
    if (onBox) eq.use('plyoBox').root.position.set(0, 0, handZ + 0.2);
    if (style === 'ball_cross') eq.use('medicineBall').root.position.set(0, 0.145, handZ);
    if (style === 'box_switch' || style === 'depth_drop') {
      const kit = showPressKit(eq.use('pressKit'), ['blocks']);
      kit.blockL.position.set(style === 'depth_drop' ? 0.48 : 0, 0, handZ);
      kit.blockR.position.set(-0.48, 0, handZ);
      kit.blockR.visible = style === 'depth_drop';
    }
    if (style === 'band') {
      // Hangs from the bar overhead and cradles the hips
      const z = pose.pelvis.z + 0.03;
      eq.pullupRig.visible = true;
      eq.pullupRig.position.set(0, 0, z);
      const strands = eq.use('resistanceBand').segments;
      const hip = (side: Side) => pose.pelvis.clone().add(on(side, v(0.175, 0.02, 0.03)));
      const under = pose.pelvis.clone().add(v(0, -0.125, 0.03));
      positionSegmentBetween(strands[0], v(0.12, 2.2, z), hip('L'));
      positionSegmentBetween(strands[1], v(-0.12, 2.2, z), hip('R'));
      positionSegmentBetween(strands[2], hip('L'), under.clone().setX(0.1));
      positionSegmentBetween(strands[3], hip('R'), under.clone().setX(-0.1));
    }
  }
}

type Hands = { L: THREE.Vector3; R: THREE.Vector3 };
const pair = (L: THREE.Vector3, R: THREE.Vector3): Hands => ({ L, R });

export type PlancheLeanSpec = {
  kind: 'planche_lean';
  /** Feet on a box, so the body lies level. */
  feet?: 'floor' | 'box';
  /** Stays in the lean. */
  hold?: boolean;
  /** Fingers turned back toward the feet, or an underhand grip on parallettes. */
  supinated?: boolean;
  parallettes?: boolean;
  /** Metres the shoulders travel past the hands. */
  lean?: number;
};

/** Rocks from a high plank to a deep straight-arm lean over the toes, holds it and returns. */
export function createPlancheLeanEvaluator(spec: PlancheLeanSpec): ExerciseEvaluator {
  const raised = spec.feet === 'box' ? 0.5 : 0;
  const toes = v(0, 0.02 + raised, -0.72);
  const handY = spec.parallettes ? 0.196 : 0.032;
  const handZ = 0.34 + (raised ? 0.05 : 0);
  return ({ eq, cycle01, phaseIndex: tempoPhase }) => {
    eq.floorMat.visible = true;
    const lean = spec.hold
      ? 0.93 + 0.008 * breath(cycle01)
      : keyframes(cycle01, [
          [0, 0],
          [0.27, 1],
          [0.76, 1],
          [1, 0],
        ]);
    // Ankles roll forward over the planted toes
    const line = makeLine('floor');
    const roll = mix(0.55, spec.hold ? 1.65 : 1.85, lean);
    line.pivot.set(0, toes.y + 0.186 * Math.sin(roll), toes.z - 0.186 * Math.cos(roll));
    const forward = v(0, -Math.sin(roll + 0.32), Math.cos(roll + 0.32));
    const sole = line.pivot.clone().addScaledVector(v(0, -forward.z, forward.y), 0.058);
    for (const side of SIDES) line[`foot${side}`].copy(sole).setX(side === 'L' ? 0.09 : -0.09);
    line.footForward = forward;
    const x = spec.parallettes ? 0.24 : 0.22;
    const at = { L: v(x, handY, handZ), R: v(-x, handY, handZ) };
    const pose = plankPose(line, lockoutAngle(line, at, raised ? -0.35 : 0.1, 0.04), 0, 0.04);
    for (const side of SIDES) {
      if (spec.parallettes) {
        // Thumbs point back at the feet with the palms turned forward
        pose[`hand${side}`].copy(at[side]);
        const s = side === 'L' ? 1 : -1;
        pose[`handGripAxis${side}`] = v(0, 0, spec.supinated ? s : -s);
      } else {
        const fingers = spec.supinated ? v(0.5, 0, -0.87) : v(0.75, 0, 0.66);
        plantHand(pose, side, at[side], v(0, 1, 0), on(side, fingers));
      }
      pose[`elbowPole${side}`].copy(on(side, v(0.5, 0.3, -0.8))).normalize();
    }
    if (spec.parallettes) eq.use('parallettes').root.position.set(0, 0, handZ);
    if (raised) eq.use('plyoBox').root.position.set(0, 0, toes.z - 0.16);
    const rockPhase: Phase = cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.76 ? 2 : 3;
    const phaseIndex = spec.hold ? tempoPhase : rockPhase;
    return { pose, phaseIndex, contraction01: 0.4 + 0.6 * lean, cycle01 };
  };
}
