import type * as THREE from 'three';
import {
  easeInOut,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  alternate,
  ARM,
  bandFromTower,
  behind,
  BENCH_TOP,
  breath,
  clamp,
  frame,
  handTo,
  leg,
  lerp,
  MAT,
  mix,
  palm,
  placeTower,
  plant,
  reach,
  SIDES,
  sign,
  straightLeg,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Moves done lying on the back. The head points to -Z, the feet to +Z. */
export type FloorMove =
  | 'crunch_tuck'
  | 'crunch_overhead'
  | 'crunch_bench'
  | 'crunch_cross'
  | 'crunch_ball'
  | 'heel_taps'
  | 'situp_straight'
  | 'situp_butterfly'
  | 'situp_plate'
  | 'situp_medball'
  | 'toe_touch'
  | 'vup_single'
  | 'vup_tuck'
  | 'hollow_rock'
  | 'hollow_tuck'
  | 'hollow_single'
  | 'hollow_plate'
  | 'deadbug_band'
  | 'deadbug_ball'
  | 'deadbug_kettlebell'
  | 'deadbug_dumbbells'
  | 'deadbug_same_side'
  | 'leg_lowering'
  | 'scissors'
  | 'wiper_straight'
  | 'wiper_bent'
  | 'leg_raise_bent'
  | 'bench_reverse_crunch'
  | 'dragon_single'
  | 'dragon_tuck'
  | 'dragon_negative';

/** Hip and rib height of a body lying on the mat. */
export const LIE_Y = MAT + 0.096;
const PALM_Y = MAT + 0.006;
const HIP_Z = 0;
const UP = vec(0, 1, 0);
const VERTICAL = Math.PI / 2;

/** Trunk lying on its back: how far the low back and the upper back are lifted, in radians. */
export const lying = (
  lower: number,
  upper: number,
  o: { y?: number; z?: number; twist?: number } = {},
) =>
  trunk(vec(0, o.y ?? LIE_Y, o.z ?? HIP_Z), behind(lower), {
    upper: behind(upper),
    neck: behind(upper + 0.12),
    twist: o.twist,
  });

export const both = (action: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => action(side, sign(side)));

export const legs = (pose: RigPose, thigh: THREE.Vector3, shin: THREE.Vector3, spread = 0.02) =>
  both((side, s) =>
    leg(
      pose,
      side,
      thigh.clone().add(vec(s * spread, 0, 0)),
      shin.clone().add(vec(s * spread, 0, 0)),
    ),
  );

export const straightLegs = (pose: RigPose, angle: number, spread = 0) =>
  both((side, s) => straightLeg(pose, side, ahead(angle).add(vec(s * spread, 0, 0))));

export const arms = (pose: RigPose, along: THREE.Vector3, inward = 0, length = ARM) =>
  both((side, s) => {
    reach(pose, side, along.clone().add(vec(-s * inward, 0, 0)), length);
    pose[`elbowPole${side}`].set(s, 0, 0);
  });

/** Fingertips beside the temples, elbows wide. They ride with the head. */
export const handsAtTemples = (pose: RigPose) =>
  both((side, s) => {
    const right = pose.torsoRight;
    const at = pose.head
      .clone()
      .addScaledVector(right, -s * 0.135)
      .addScaledVector(pose.torsoForward, 0.02);
    const elbow = right.clone().multiplyScalar(-s).addScaledVector(pose.torsoForward, 0.12);
    handTo(pose, side, at, elbow);
  });

const palmsOnFloor = (pose: RigPose, x = 0.27, z = HIP_Z - 0.02) =>
  both((side, s) => palm(pose, side, vec(s * x, PALM_Y, z), vec(s, 0.15, 0)));

export const feetPlanted = (pose: RigPose, z: number, x = 0.12) =>
  both((side, s) => plant(pose, side, vec(s * x, MAT, z), vec(s * 0.05, 1, 0.3)));

/** Roll up from the floor: the upper back peels off first, then the low back. */
const situp = (t: number, top = 1.42) =>
  lying(
    lerp(0, top, easeInOut(clamp((t - 0.2) / 0.8, 0, 1))),
    lerp(0.03, top - 0.04, easeInOut(clamp(t / 0.8, 0, 1))),
  );

const TABLE_SHIN = ahead(0);

export const floorMove =
  (move: FloorMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, phaseIndex, eq } = ctx;
    eq.floorMat.visible = true;
    const still = breath(cycle01) * 2;
    const turns = alternate(cycle01);
    const active = Math.max(turns.a, turns.b);
    const effort = 0.4 + 0.6 * depth;
    const out = (pose: RigPose, amount = effort, phase: Phase = phaseIndex) =>
      frame(ctx, pose, amount, phase);

    switch (move) {
      // -------------------------------------------------------------------
      // Crunches
      // -------------------------------------------------------------------
      case 'crunch_tuck': {
        const tail = 0.42 * depth;
        const pose = lying(-tail, 0.04 + 0.62 * depth, { y: LIE_Y + 0.21 * Math.sin(tail) });
        legs(pose, ahead(VERTICAL + 0.62 * depth), ahead(0.1 + 0.25 * depth));
        handsAtTemples(pose);
        return out(pose);
      }
      case 'crunch_overhead': {
        const pose = lying(0.04 * depth, 0.03 + 0.62 * depth);
        feetPlanted(pose, HIP_Z + 0.46);
        arms(pose, behind(0.1 + 0.62 * depth), 0.12);
        return out(pose);
      }
      case 'crunch_bench': {
        const pose = lying(0.04 * depth, 0.03 + 0.62 * depth);
        eq.flatBench.visible = true;
        eq.flatBench.rotation.y = Math.PI / 2;
        eq.flatBench.position.set(0, 0, HIP_Z + 0.4);
        legs(pose, ahead(1.24), ahead(-0.02), 0.04);
        handsAtTemples(pose);
        return out(pose);
      }
      case 'crunch_cross': {
        // Right ankle over the left thigh; the left shoulder curls toward the right knee.
        const pose = lying(0.04 * depth, 0.03 + 0.62 * depth, { twist: -0.6 * depth });
        plant(pose, 'L', vec(0.11, MAT, HIP_Z + 0.44), vec(0, 1, 0.3));
        const thigh = ahead(0.95);
        const over = vec(0.09, LIE_Y, HIP_Z)
          .addScaledVector(thigh, 0.34)
          .add(vec(0.06, 0.09, -0.07));
        plant(pose, 'R', over, vec(-1, 0.35, 0.1), vec(0.5, 0.8, 0.2));
        handsAtTemples(pose);
        return out(pose);
      }
      case 'crunch_ball': {
        const curl = 1 - depth;
        const pose = trunk(vec(0, 0.61, 0.13), behind(0.38), {
          upper: behind(lerp(-0.42, 0.95, curl)),
          neck: behind(lerp(-0.55, 1.05, curl)),
        });
        eq.use('swissBall').root.position.set(0, 0.32, -0.17);
        both((side, s) =>
          plant(pose, side, vec(s * 0.2, MAT, 0.58), vec(s * 0.2, 0.8, 0.6), vec(s * 0.15, 0, 1)),
        );
        handsAtTemples(pose);
        return out(pose, 0.35 + 0.65 * curl);
      }
      case 'heel_taps': {
        // Shoulder blades stay up; the ribs bend sideways so one hand slides to its heel.
        const bend = turns.a - turns.b;
        const across = -0.5 * bend;
        const upper = behind(0.52)
          .add(vec(across, 0, 0))
          .normalize();
        const pose = trunk(vec(0, LIE_Y, HIP_Z), behind(0.06), {
          upper,
          neck: upper.clone().add(vec(across * 0.4, 0.05, 0)),
        });
        feetPlanted(pose, HIP_Z + 0.36, 0.17);
        both((side, s) => {
          const heel = vec(s * 0.29, MAT + 0.075, HIP_Z + 0.27);
          reach(pose, side, heel.sub(pose.ribcage).add(vec(-s * 0.16, 0, 0)), 0.51);
          pose[`elbowPole${side}`].set(s, 0.4, 0);
        });
        return out(pose, 0.55 + 0.45 * active, turns.phase);
      }

      // -------------------------------------------------------------------
      // Sit-ups
      // -------------------------------------------------------------------
      case 'situp_straight': {
        const pose = situp(depth);
        straightLegs(pose, -0.03, 0.03);
        arms(pose, mix(ahead(0.35), ahead(-0.06), depth));
        return out(pose);
      }
      case 'situp_butterfly': {
        const pose = situp(depth, 1.62);
        both((side, s) => {
          // Soles pressed together, knees dropped out to the sides.
          plant(
            pose,
            side,
            vec(s * 0.012, MAT + 0.06, HIP_Z + 0.4),
            vec(s, 0.12, 0),
            vec(0, 0.2, 1),
          );
          pose[`elbowPole${side}`].set(s, 0.3, 0);
        });
        arms(pose, behind(lerp(0.1, 3.45, depth)), 0.1);
        return out(pose);
      }
      case 'situp_plate': {
        const pose = situp(depth, 1.36);
        feetPlanted(pose, HIP_Z + 0.5);
        const plate = eq.use('weightPlate').root;
        plate.position.copy(pose.ribcage).addScaledVector(pose.torsoForward, 0.145);
        plate.quaternion.setFromUnitVectors(vec(0, 0, 1), pose.torsoForward);
        both((side, s) => {
          const at = plate.position
            .clone()
            .addScaledVector(pose.torsoRight, -s * 0.15)
            .addScaledVector(pose.torsoForward, 0.035);
          handTo(
            pose,
            side,
            at,
            pose.pelvis
              .clone()
              .sub(pose.ribcage)
              .add(vec(s * 0.5, 0, 0)),
            'flat',
          );
          pose[`handPalmNormal${side}`] = pose.torsoForward.clone();
          pose[`handForward${side}`] = pose.torsoRight.clone().multiplyScalar(s);
        });
        return out(pose);
      }
      case 'situp_medball': {
        const pose = situp(depth, 1.42);
        feetPlanted(pose, HIP_Z + 0.5);
        const ball = eq.use('medicineBall').root;
        const along = behind(lerp(0.12, VERTICAL, depth));
        ball.position.copy(pose.ribcage).addScaledVector(along, 0.5);
        both((side, s) => {
          const at = ball.position
            .clone()
            .add(vec(s * 0.145, 0, 0))
            .addScaledVector(along, -0.05);
          handTo(pose, side, at, vec(s, 0, 0.1), 'flat');
          pose[`handPalmNormal${side}`] = vec(s, 0, 0);
          pose[`handForward${side}`] = along.clone();
        });
        return out(pose);
      }

      // -------------------------------------------------------------------
      // V-ups and toe touches
      // -------------------------------------------------------------------
      case 'toe_touch': {
        const pose = lying(0.05 * depth, 0.03 + 0.78 * depth);
        straightLegs(pose, VERTICAL - 0.02);
        const toes = vec(0, LIE_Y + 0.9, HIP_Z + 0.03).sub(pose.ribcage);
        arms(pose, mix(UP, toes.normalize(), depth));
        return out(pose);
      }
      case 'vup_single': {
        const t = active;
        const side: Side = turns.a > 0 ? 'R' : 'L';
        const pose = lying(lerp(0.02, 0.66, t), lerp(0.3, 0.98, t));
        straightLegs(pose, 0.14);
        if (t > 0) straightLeg(pose, side, ahead(lerp(0.14, 1.12, t)));
        arms(pose, behind(lerp(0.4, 2.55, t)), 0.08 * t);
        return out(pose, 0.55 + 0.45 * t, turns.phase);
      }
      case 'vup_tuck': {
        const pose = lying(lerp(0.02, 0.86, depth), lerp(0.3, 1.18, depth));
        legs(pose, ahead(lerp(0.14, 1.32, depth)), ahead(lerp(0.14, -0.42, depth)), 0.01);
        if (depth < 0.06) straightLegs(pose, 0.14);
        arms(pose, behind(lerp(0.4, 3.0, depth)));
        return out(pose, 0.5 + 0.5 * depth);
      }

      // -------------------------------------------------------------------
      // Hollow holds
      // -------------------------------------------------------------------
      case 'hollow_rock': {
        // One rigid banana that rolls along the curve of the back.
        const rock = Math.sin(cycle01 * Math.PI * 2) * 0.24;
        const [low, high] = [0.05 - rock, 0.4 - rock];
        const lift = Math.max(0, -0.22 * Math.sin(low), -0.22 * (Math.sin(low) + Math.sin(high)));
        const pose = lying(low, high, { y: LIE_Y + lift, z: HIP_Z - rock * 0.35 });
        straightLegs(pose, 0.32 + rock);
        arms(pose, behind(0.5 - rock), 0.12);
        const phase: Phase = cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
        return out(pose, 0.85, phase);
      }
      case 'hollow_tuck': {
        const pose = lying(0.02, 0.52 + still);
        legs(pose, ahead(VERTICAL + 0.05), ahead(0.02));
        arms(pose, ahead(0.12), -0.12);
        return out(pose, 0.78);
      }
      case 'hollow_single': {
        const pose = lying(0.02, 0.46 + still);
        leg(pose, 'R', ahead(VERTICAL + 0.05), ahead(0.02));
        straightLeg(pose, 'L', ahead(0.18));
        arms(pose, ahead(0.12), -0.12);
        return out(pose, 0.82);
      }
      case 'hollow_plate': {
        const pose = lying(0.02, 0.36 + still);
        straightLegs(pose, 0.2);
        const along = behind(0.36);
        const plate = eq.use('weightPlate').root;
        plate.position.copy(pose.ribcage).addScaledVector(along, 0.54);
        plate.quaternion.setFromUnitVectors(vec(0, 0, 1), vec(0, along.z, -along.y).negate());
        both((side, s) => {
          handTo(pose, side, plate.position.clone().add(vec(s * 0.185, 0, 0)), vec(s, 0, 0));
          pose[`handGripAxis${side}`] = along.clone().multiplyScalar(s);
        });
        return out(pose, 0.9);
      }

      // -------------------------------------------------------------------
      // Dead bugs
      // -------------------------------------------------------------------
      case 'deadbug_band':
      case 'deadbug_ball':
      case 'deadbug_kettlebell':
      case 'deadbug_dumbbells':
      case 'deadbug_same_side': {
        const pose = lying(0, 0.03);
        const withBall = move === 'deadbug_ball';
        const thigh = ahead(withBall ? 1.12 : VERTICAL);
        const down = { R: turns.a, L: turns.b };
        both((side) => {
          const t = down[side];
          // The knee opens as the thigh drops, so the heel travels low and away.
          leg(pose, side, ahead(lerp(withBall ? 1.12 : VERTICAL, 0.12, t)), ahead(lerp(0, 0.1, t)));
          if (t <= 0) leg(pose, side, thigh, TABLE_SHIN);
        });
        const movesArm = (side: Side) =>
          move === 'deadbug_same_side' ? down[side] : down[side === 'L' ? 'R' : 'L'];
        const overhead = (side: Side) => behind(lerp(VERTICAL, 0.14, movesArm(side)));

        if (move === 'deadbug_band') {
          placeTower(eq, 'back', vec(0, 0, -0.45), 0.4);
          arms(pose, ahead(0.95), 0.06);
          both((side) => (pose[`handPosture${side}`] = 'grip'));
          bandFromTower(eq, 0.62, pose.handL, pose.handR);
        } else if (move === 'deadbug_kettlebell') {
          eq.kettlebell.visible = true;
          const grip = vec(0, LIE_Y + 0.5, pose.ribcage.z);
          positionKettlebellAtHand(eq.kettlebell, grip, vec(0, -1, 0), vec(0, 0, 1));
          both((side, s) => {
            handTo(pose, side, grip.clone().add(vec(s * 0.062, 0, 0)), vec(s, 0, 0.4), 'grip');
            pose[`handGripAxis${side}`] = vec(0, s, 0);
          });
        } else if (withBall) {
          const ball = eq.use('swissBall').root;
          ball.position.set(0, 0.56, HIP_Z - 0.13);
          both((side, s) => {
            const t = movesArm(side);
            const press = ball.position.clone().add(vec(s * 0.15, 0.06, -0.285));
            palm(pose, side, press, vec(s, 0.2, -0.2), vec(0, 1, 0.1), vec(0, 0, -1));
            if (t <= 0) return;
            const stretched = vec(0, 0, 0).copy(press);
            reach(pose, side, behind(0.14));
            stretched.lerp(pose[`hand${side}`], t).add(vec(0, 0.12 * Math.sin(t * Math.PI), 0));
            handTo(pose, side, stretched, vec(s, 0.2, -0.2));
          });
        } else {
          both((side, s) => {
            reach(pose, side, overhead(side));
            pose[`elbowPole${side}`].set(s, 0, 0);
          });
          if (move === 'deadbug_dumbbells') {
            for (const side of SIDES) {
              const bell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
              bell.visible = true;
              pose[`handPosture${side}`] = 'grip';
              syncDumbbellToGrip(pose, side, bell, vec(-sign(side), 0, 0));
            }
          }
        }
        return out(pose, 0.55 + 0.45 * active, turns.phase);
      }

      // -------------------------------------------------------------------
      // Leg lowering, scissors and wipers
      // -------------------------------------------------------------------
      case 'leg_lowering': {
        const pose = lying(0, 0.03);
        straightLeg(pose, 'R', ahead(lerp(VERTICAL - 0.03, 0.1, turns.a)));
        straightLeg(pose, 'L', ahead(lerp(VERTICAL - 0.03, 0.1, turns.b)));
        palmsOnFloor(pose);
        return out(pose, 0.5 + 0.5 * active, turns.phase);
      }
      case 'scissors': {
        const pose = lying(0.02, 0.05);
        const wide = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 4);
        both((side, s) => {
          // Right leg on top for one crossing, left leg for the next.
          const stack = Math.cos(cycle01 * Math.PI * 2) * s * 0.075;
          straightLeg(pose, side, ahead(0.3 + stack).add(vec(s * lerp(-0.13, 0.42, wide), 0, 0)));
        });
        palmsOnFloor(pose);
        const phase: Phase =
          cycle01 < 0.12 || cycle01 >= 0.88 ? 3 : cycle01 < 0.38 ? 0 : cycle01 < 0.62 ? 1 : 2;
        return out(pose, 0.8, phase);
      }
      case 'wiper_straight':
      case 'wiper_bent': {
        const bent = move === 'wiper_bent';
        // Legs drop to the figure's right first, then to its left.
        const side = turns.b - turns.a;
        const angle = side * (bent ? 1.12 : 1.22);
        const pose = trunk(vec(0, LIE_Y + Math.abs(side) * 0.035, HIP_Z), behind(0), {
          upper: behind(0.01),
          hipTwist: angle * 0.72,
        });
        both((leftOrRight, s) => {
          const thigh = vec(Math.sin(angle), Math.cos(angle), 0);
          if (bent) leg(pose, leftOrRight, thigh, vec(0, 0.02, 1));
          else straightLeg(pose, leftOrRight, thigh);
          palm(
            pose,
            leftOrRight,
            vec(s * 0.7, PALM_Y, pose.ribcage.z + 0.02),
            vec(0, 0.4, 1),
            vec(s, 0, 0),
          );
        });
        return out(pose, 0.5 + 0.5 * active, turns.phase);
      }
      case 'leg_raise_bent': {
        const pose = lying(0, 0.03);
        legs(pose, ahead(lerp(VERTICAL + 0.1, 0.74, depth)), ahead(lerp(0.05, -0.76, depth)));
        palmsOnFloor(pose);
        return out(pose, 1 - 0.4 * depth);
      }

      // -------------------------------------------------------------------
      // On the bench, hands gripping it behind the head
      // -------------------------------------------------------------------
      default: {
        eq.flatBench.visible = true;
        eq.floorMat.visible = false;
        const ribs = vec(0, BENCH_TOP + 0.098, -0.3);
        const grip = (pose: RigPose) =>
          both((side, s) => {
            handTo(
              pose,
              side,
              vec(s * 0.155, BENCH_TOP - 0.02, -0.57),
              vec(s * 0.6, 0.9, -0.1),
              'grip',
            );
            pose[`handGripAxis${side}`] = vec(0, 0, s);
          });

        if (move === 'bench_reverse_crunch') {
          const low = behind(-0.95 * depth);
          const high = behind(-0.18 * depth);
          const pelvis = ribs.clone().addScaledVector(high, -0.22).addScaledVector(low, -0.22);
          const pose = trunk(pelvis, low, { upper: high, neck: behind(0.04) });
          legs(pose, ahead(lerp(1.35, 2.5, depth)), ahead(lerp(-0.25, 0.75, depth)));
          grip(pose);
          return out(pose);
        }

        const angle = lerp(1.18, 0.2, depth);
        const line = behind(-angle);
        const pelvis = ribs.clone().addScaledVector(line, -0.44);
        const pose = trunk(pelvis, line, { neck: behind(-0.02) });
        grip(pose);
        straightLegs(pose, angle);
        if (move === 'dragon_single') {
          leg(pose, 'L', ahead(angle + 1.75), ahead(angle - 0.7));
        } else if (move === 'dragon_tuck') {
          legs(pose, ahead(angle + 1.2), ahead(angle - 0.95));
        } else if (phaseIndex === 2) {
          // Knees tuck in to make the way back up easy; only the lowering is trained.
          const tuck = Math.sin(clamp(depth, 0, 1) * Math.PI) ** 0.8;
          legs(pose, ahead(angle + 1.5 * tuck), ahead(angle - 0.9 * tuck));
          if (tuck < 0.05) straightLegs(pose, angle);
          return out(pose, 0.55);
        }
        return out(pose, 0.65 + 0.35 * depth);
      }
    }
  };
