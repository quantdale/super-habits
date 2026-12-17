import { describe, expect, it } from 'vitest';
import {
  EXPERIMENTAL_SKINNED_ANIM_IDS,
  getSkinnedClip,
  hasSkinnedClip,
} from '@/reboot/workout/studio3d/skinnedClips';
import {
  auditSkinnedClipCollisions,
  evaluateSkinnedClipFK,
  jointInteriorAngleDeg,
} from '@/reboot/workout/studio3d/skinnedClips/fkEvaluator';

const SAMPLES = 96;

describe('Biomechanical Skinned v2 Clips (4 Experimental Exercises)', () => {
  it('isolates the skinned v2 methodology strictly to the 4 experimental exercises', () => {
    expect(EXPERIMENTAL_SKINNED_ANIM_IDS).toEqual([
      'cardio_run',
      'mountain_climber',
      'burpee',
      'worlds_greatest_stretch',
    ]);
    for (const id of EXPERIMENTAL_SKINNED_ANIM_IDS) {
      expect(hasSkinnedClip(id)).toBe(true);
      expect(getSkinnedClip(id)).not.toBeNull();
    }
    // Unrelated exercises must remain untouched on FormaRig
    expect(hasSkinnedClip('push_up')).toBe(false);
    expect(hasSkinnedClip('back_squat')).toBe(false);
    expect(hasSkinnedClip('pull_up')).toBe(false);
    expect(getSkinnedClip('push_up')).toBeNull();
  });

  for (const animId of EXPERIMENTAL_SKINNED_ANIM_IDS) {
    describe(`${animId}`, () => {
      const clip = getSkinnedClip(animId)!;

      it('passes full 96-frame 3D capsule-capsule self-collision audit with zero unintended penetrations', () => {
        const audit = auditSkinnedClipCollisions(clip, SAMPLES);
        expect(
          audit.offendingFrames,
          `Collision ${audit.worstPair} at c=${audit.worstCycle01}`,
        ).toBe(0);
        expect(audit.maxPenetrationCm, `Worst pair ${audit.worstPair}`).toBeLessThanOrEqual(0.25);
      });

      it('has unit-length quaternions, zero antipodal roll flips, and exact periodic loop closure', () => {
        for (const [bone, vals] of Object.entries(clip.rotations)) {
          const nKeys = vals.length / 4;
          expect(nKeys).toBe(clip.frameCount);
          for (let i = 0; i < nKeys; i++) {
            const x = vals[i * 4];
            const y = vals[i * 4 + 1];
            const z = vals[i * 4 + 2];
            const w = vals[i * 4 + 3];
            const norm = Math.hypot(x, y, z, w);
            expect(norm, `${bone}[${i}] norm`).toBeCloseTo(1, 2);
            if (i > 0) {
              const dot =
                x * vals[(i - 1) * 4] +
                y * vals[(i - 1) * 4 + 1] +
                z * vals[(i - 1) * 4 + 2] +
                w * vals[(i - 1) * 4 + 3];
              expect(dot, `${bone} hemisphere flip at key ${i}`).toBeGreaterThan(0.4);
            }
          }
        }
        const f0 = evaluateSkinnedClipFK(clip, 0);
        const fEnd = evaluateSkinnedClipFK(clip, 0.9999);
        for (const joint of ['pelvis', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r']) {
          expect(f0.positions[joint].distanceTo(fEnd.positions[joint])).toBeLessThan(0.015);
        }
      });
    });
  }

  it('Treadmill Run: grounded belt contact, symmetric L/R gait, upright posture, synced belt speed', () => {
    const clip = getSkinnedClip('cardio_run')!;
    expect(clip.surfaceType).toBe('treadmill');
    expect(clip.surfaceY).toBeCloseTo(0.111, 3);
    // Exact integer multiple of 0.35m treadmill stripe pitch for seamless belt loop
    expect(
      Math.abs(clip.beltTravelPerCycle / 0.35 - Math.round(clip.beltTravelPerCycle / 0.35)),
    ).toBeLessThan(1e-3);

    let minBallY = Infinity;
    let maxBallY = -Infinity;
    let knLMin = Infinity;
    let knLMax = -Infinity;
    let elLMin = Infinity;
    let elLMax = -Infinity;
    let maxLeanDeg = 0;
    let maxSymErr = 0;

    for (let i = 0; i < SAMPLES; i++) {
      const c = i / SAMPLES;
      const { positions: p } = evaluateSkinnedClipFK(clip, c);
      const { positions: pHalf } = evaluateSkinnedClipFK(clip, (c + 0.5) % 1);

      minBallY = Math.min(minBallY, p.ball_l.y, p.ball_r.y);
      maxBallY = Math.max(maxBallY, p.ball_l.y, p.ball_r.y);

      const knL = jointInteriorAngleDeg(p.thigh_l, p.calf_l, p.foot_l);
      const elL = jointInteriorAngleDeg(p.upperarm_l, p.lowerarm_l, p.hand_l);
      knLMin = Math.min(knLMin, knL);
      knLMax = Math.max(knLMax, knL);
      elLMin = Math.min(elLMin, elL);
      elLMax = Math.max(elLMax, elL);

      const spineVec = p.neck_01.clone().sub(p.pelvis).normalize();
      const leanDeg = (Math.acos(Math.max(-1, Math.min(1, spineVec.y))) * 180) / Math.PI;
      maxLeanDeg = Math.max(maxLeanDeg, leanDeg);

      // L<->R half-cycle symmetry on ankles
      const mirrorR = pHalf.foot_r.clone();
      mirrorR.x = -mirrorR.x;
      maxSymErr = Math.max(maxSymErr, p.foot_l.distanceTo(mirrorR));
    }

    // Ball bone sits ~1.5-3.5cm above bottom of shoe sole -> grounded right on 0.111m belt (no 5-8cm levitation!)
    expect(minBallY).toBeGreaterThanOrEqual(0.115);
    expect(minBallY).toBeLessThanOrEqual(0.155);
    expect(maxBallY).toBeGreaterThan(0.42); // real swing recovery clearance
    expect(knLMin).toBeLessThan(80);
    expect(knLMax).toBeGreaterThan(150);
    expect(elLMin).toBeGreaterThan(55);
    expect(elLMax).toBeLessThan(120);
    expect(maxLeanDeg).toBeLessThan(16); // eliminates 22.5 deg hunched baseline torso
    expect(maxSymErr).toBeLessThan(0.02); // eliminates 3.2cm baseline L/R limp
  });

  it('Mountain Climber: authentic high-plank incline (shoulders > hips), locked straight arms, deep knee drive', () => {
    const clip = getSkinnedClip('mountain_climber')!;
    let minShoulderMinusPelvisY = Infinity;
    let minElbow = Infinity;
    let minKnee = Infinity;
    let maxKnee = -Infinity;
    let minKneeY = Infinity;
    const handL0 = evaluateSkinnedClipFK(clip, 0).positions.hand_l;
    let maxHandDrift = 0;

    for (let i = 0; i < SAMPLES; i++) {
      const { positions: p } = evaluateSkinnedClipFK(clip, i / SAMPLES);
      const shY = 0.5 * (p.upperarm_l.y + p.upperarm_r.y);
      minShoulderMinusPelvisY = Math.min(minShoulderMinusPelvisY, shY - p.pelvis.y);
      minElbow = Math.min(
        minElbow,
        jointInteriorAngleDeg(p.upperarm_l, p.lowerarm_l, p.hand_l),
        jointInteriorAngleDeg(p.upperarm_r, p.lowerarm_r, p.hand_r),
      );
      const knL = jointInteriorAngleDeg(p.thigh_l, p.calf_l, p.foot_l);
      minKnee = Math.min(minKnee, knL);
      maxKnee = Math.max(maxKnee, knL);
      minKneeY = Math.min(minKneeY, p.calf_l.y, p.calf_r.y);
      maxHandDrift = Math.max(maxHandDrift, p.hand_l.distanceTo(handL0));
    }

    // Shoulders strictly higher than pelvis on 100% of frames (eliminates upside-down butt-up pike!)
    expect(minShoulderMinusPelvisY).toBeGreaterThan(0.02);
    expect(minElbow).toBeGreaterThan(158); // straight weight-bearing plank arms
    expect(maxHandDrift).toBeLessThan(0.015); // locked palms
    expect(minKnee).toBeLessThan(58); // deep athletic knee drive
    expect(maxKnee).toBeGreaterThan(160); // straight trailing plank leg
    expect(minKneeY).toBeGreaterThan(0.2); // knees stay >=18cm above mat with unmistakable daylight (ZERO kneeling!)
  });

  it('Burpee: full squat, deep pushup, and explosive vertical overhead jump with triple extension', () => {
    const clip = getSkinnedClip('burpee')!;
    let minKnee = Infinity;
    let maxKnee = -Infinity;
    let minElbow = Infinity;
    let maxHandY = -Infinity;
    let maxFootY = -Infinity;
    let minSpineHorizontalDot = 1;
    let maxGroundedHandX = 0;

    for (let i = 0; i < SAMPLES; i++) {
      const { positions: p } = evaluateSkinnedClipFK(clip, i / SAMPLES);
      const kn = jointInteriorAngleDeg(p.thigh_l, p.calf_l, p.foot_l);
      const el = jointInteriorAngleDeg(p.upperarm_l, p.lowerarm_l, p.hand_l);
      minKnee = Math.min(minKnee, kn);
      maxKnee = Math.max(maxKnee, kn);
      minElbow = Math.min(minElbow, el);
      maxHandY = Math.max(maxHandY, p.hand_l.y, p.hand_r.y);
      maxFootY = Math.max(maxFootY, Math.min(p.foot_l.y, p.foot_r.y));
      if (p.hand_l.y < 0.25) {
        maxGroundedHandX = Math.max(maxGroundedHandX, Math.abs(p.hand_l.x), Math.abs(p.hand_r.x));
      }
      const spineUpY = Math.abs(p.neck_01.clone().sub(p.pelvis).normalize().y);
      minSpineHorizontalDot = Math.min(minSpineHorizontalDot, spineUpY);
    }

    expect(minKnee).toBeLessThan(50); // deep athletic squat
    expect(maxKnee).toBeGreaterThan(170); // full triple-extension jump
    expect(minElbow).toBeLessThan(85); // genuine deep pushup
    expect(minSpineHorizontalDot).toBeLessThan(0.25); // horizontal plank/pushup body line
    expect(maxHandY).toBeGreaterThan(1.95); // full straight overhead vertical reach
    expect(maxFootY).toBeGreaterThan(0.2); // genuine airborne vertical jump clearance
    expect(maxGroundedHandX).toBeLessThan(0.36); // plank/pushup hands stay strictly inside ±0.42m green mat!
  });

  it("World's Greatest Stretch: deep runner's lunge, straight active rear leg, locked support palm, and vertical sky reach", () => {
    const clip = getSkinnedClip('worlds_greatest_stretch')!;
    let minRearKnee = Infinity;
    let minFrontKnee = Infinity;
    let maxFrontKnee = -Infinity;
    let maxLeftHandY = -Infinity;
    let minLeftHandY = Infinity;
    let minLeftElbowY = Infinity;
    let minLeftElbowDeg = Infinity;
    let minLeftTipY = Infinity;
    let maxLeftHandMinusKneeX = -Infinity;
    let minHandSep = Infinity;
    const sup0 = evaluateSkinnedClipFK(clip, 0).positions.hand_r;
    let maxSupDrift = 0;

    for (let i = 0; i < SAMPLES; i++) {
      const { positions: p } = evaluateSkinnedClipFK(clip, i / SAMPLES);
      const knL = jointInteriorAngleDeg(p.thigh_l, p.calf_l, p.foot_l);
      const knR = jointInteriorAngleDeg(p.thigh_r, p.calf_r, p.foot_r);
      const elL = jointInteriorAngleDeg(p.upperarm_l, p.lowerarm_l, p.hand_l);
      minFrontKnee = Math.min(minFrontKnee, knL);
      maxFrontKnee = Math.max(maxFrontKnee, knL);
      minRearKnee = Math.min(minRearKnee, knR);
      maxLeftHandY = Math.max(maxLeftHandY, p.hand_l.y);
      minLeftHandY = Math.min(minLeftHandY, p.hand_l.y);
      minLeftElbowY = Math.min(minLeftElbowY, p.lowerarm_l.y);
      minLeftElbowDeg = Math.min(minLeftElbowDeg, elL);
      minLeftTipY = Math.min(minLeftTipY, p.middle_02_l.y);
      maxLeftHandMinusKneeX = Math.max(maxLeftHandMinusKneeX, p.hand_l.x - p.calf_l.x);
      minHandSep = Math.min(minHandSep, p.hand_l.distanceTo(p.hand_r));
      maxSupDrift = Math.max(maxSupDrift, p.hand_r.distanceTo(sup0));
    }

    expect(minFrontKnee).toBeGreaterThan(60);
    expect(maxFrontKnee).toBeLessThan(105);
    expect(minRearKnee).toBeGreaterThan(158); // strong active straight rear leg
    expect(maxSupDrift).toBeLessThan(0.02); // locked support right palm
    expect(minLeftHandY).toBeLessThan(0.22); // wrist drops low beside front instep
    expect(minLeftTipY).toBeLessThan(0.14); // hand reaches cleanly down to instep/mat
    expect(minLeftElbowY).toBeLessThan(0.42); // inside elbow drops ~24cm below shoulder toward instep
    expect(minLeftElbowDeg).toBeLessThan(85); // genuine bent-elbow instep drop
    expect(maxLeftHandY).toBeGreaterThan(1.3); // proud vertical T-stacked sky reach
    expect(maxLeftHandMinusKneeX).toBeLessThan(-0.04); // left arm stays strictly MEDIAL to front knee (never crosses outside leg!)
    expect(minHandSep).toBeGreaterThan(0.14); // zero hand-on-hand overlap during elbow drop!
  });
});
