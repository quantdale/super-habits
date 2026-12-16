import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildFormaRig } from '@/reboot/workout/studio3d/mannequin';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import { TREADMILL_RUN_CLIP } from '@/reboot/workout/studio3d/referenceClips/treadmillRunClip';
import { MOUNTAIN_CLIMBER_CLIP } from '@/reboot/workout/studio3d/referenceClips/mountainClimberClip';
import { BURPEE_CLIP } from '@/reboot/workout/studio3d/referenceClips/burpeeClip';
import { WORLDS_GREATEST_STRETCH_CLIP } from '@/reboot/workout/studio3d/referenceClips/worldsGreatestStretchClip';

function jointAngleDeg(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): number {
  const v1 = new THREE.Vector3().subVectors(a, b).normalize();
  const v2 = new THREE.Vector3().subVectors(c, b).normalize();
  return THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)));
}

describe('Reference-driven 3D exercise animation POC invariants', () => {
  it('embeds explicit real-world provenance metadata on all 4 reference clips', () => {
    for (const clip of [
      TREADMILL_RUN_CLIP,
      MOUNTAIN_CLIMBER_CLIP,
      BURPEE_CLIP,
      WORLDS_GREATEST_STRETCH_CLIP,
    ]) {
      expect(clip.source.length).toBeGreaterThan(15);
      expect(clip.license.length).toBeGreaterThan(5);
      expect(clip.pipeline.length).toBeGreaterThan(15);
      expect(clip.frames.length).toBeGreaterThanOrEqual(48);
    }
  });

  it('Treadmill Run: runs forward on belt (no moonwalking), has true airborne flight, heel recovery & contralateral arm swing', () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const steps = 48;

    const footLZ: number[] = [];
    const footLY: number[] = [];
    const footRY: number[] = [];
    const handLZ: number[] = [];
    let maxKneeFlexDeg = 0;
    let stanceBackwardSteps = 0;
    let stanceForwardSteps = 0;
    let flightFrames = 0;

    for (let i = 0; i < steps; i++) {
      const c = i / steps;
      const frame = evaluateExerciseAnimation('cardio_run', 0, eq, c);
      const solved = rig.updatePose(frame.pose);
      footLZ.push(solved.footL.z);
      footLY.push(solved.footL.y);
      footRY.push(solved.footR.y);
      handLZ.push(solved.handL.z);

      const flex = 180 - jointAngleDeg(solved.hipL, solved.kneeL, solved.footL);
      if (flex > maxKneeFlexDeg) maxKneeFlexDeg = flex;
      // Double-float flight: both shoes clearly elevated above treadmill belt top (0.111m)
      if (solved.footL.y > 0.145 && solved.footR.y > 0.145) {
        flightFrames += 1;
      }
    }

    // Check stance-phase foot velocity: when foot is in the lowest 35% of its vertical arc (grounded on belt),
    // it MUST travel BACKWARD (-Z) matching the backward-moving treadmill belt!
    const minFootLY = Math.min(...footLY);
    const stanceThreshY = minFootLY + 0.065;
    for (let i = 0; i < steps; i++) {
      const next = (i + 1) % steps;
      if (footLY[i] <= stanceThreshY && footLY[next] <= stanceThreshY) {
        const dz = footLZ[next] - footLZ[i];
        if (dz < -0.005) stanceBackwardSteps += 1;
        else if (dz > 0.005) stanceForwardSteps += 1;
      }
    }

    // Contralateral arm-leg correlation (handL swings opposite footL)
    const meanF = footLZ.reduce((a, b) => a + b, 0) / steps;
    const meanH = handLZ.reduce((a, b) => a + b, 0) / steps;
    let cov = 0;
    let varF = 0;
    let varH = 0;
    for (let i = 0; i < steps; i++) {
      const df = footLZ[i] - meanF;
      const dh = handLZ[i] - meanH;
      cov += df * dh;
      varF += df * df;
      varH += dh * dh;
    }
    const corr = cov / Math.sqrt(varF * varH);

    expect(stanceBackwardSteps).toBeGreaterThanOrEqual(8);
    expect(stanceForwardSteps).toBe(0);
    expect(flightFrames).toBeGreaterThanOrEqual(6);
    expect(maxKneeFlexDeg).toBeGreaterThanOrEqual(80);
    expect(corr).toBeLessThan(-0.5);
  });

  it('Mountain Climber: locks palms flat, prevents knee-mat kneeling, and alternates continuous knee drives', () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const steps = 48;

    let minKneeY = Infinity;
    let maxKneeLZ = -Infinity;
    let maxKneeRZ = -Infinity;
    let maxHandDrift = 0;
    let minKneeAboveAnkle = Infinity;
    let refHandL: THREE.Vector3 | null = null;
    const kneeLTraj: THREE.Vector3[] = [];
    const kneeRTraj: THREE.Vector3[] = [];

    for (let i = 0; i < steps; i++) {
      const frame = evaluateExerciseAnimation('mountain_climber', 0, eq, i / steps);
      const solved = rig.updatePose(frame.pose);
      kneeLTraj.push(solved.kneeL.clone());
      kneeRTraj.push(solved.kneeR.clone());
      minKneeY = Math.min(minKneeY, solved.kneeL.y, solved.kneeR.y);
      maxKneeLZ = Math.max(maxKneeLZ, solved.kneeL.z);
      maxKneeRZ = Math.max(maxKneeRZ, solved.kneeR.z);
      minKneeAboveAnkle = Math.min(
        minKneeAboveAnkle,
        solved.kneeL.y - (solved.footL.y + 0.058),
        solved.kneeR.y - (solved.footR.y + 0.058),
      );
      if (!refHandL) refHandL = solved.handL.clone();
      maxHandDrift = Math.max(maxHandDrift, solved.handL.distanceTo(refHandL));
      expect(frame.pose.handPostureL).toBe('flat');
      expect(frame.pose.handPostureR).toBe('flat');
    }

    // Exact 50% anti-phase L<->R mirror symmetry (0.75 is the exact mirror of 0.25!)
    let maxMirrorDiff = 0;
    for (let i = 0; i < steps; i++) {
      const opp = (i + steps / 2) % steps;
      maxMirrorDiff = Math.max(
        maxMirrorDiff,
        Math.abs(kneeLTraj[i].y - kneeRTraj[opp].y),
        Math.abs(kneeLTraj[i].z - kneeRTraj[opp].z),
      );
    }

    expect(minKneeY).toBeGreaterThanOrEqual(0.23);
    expect(minKneeAboveAnkle).toBeGreaterThanOrEqual(0.06); // knee ALWAYS >= +6-8cm above ankle -> ZERO downward-V!
    expect(maxMirrorDiff).toBeLessThan(0.015);
    expect(maxKneeLZ).toBeGreaterThanOrEqual(0.24);
    expect(maxKneeRZ).toBeGreaterThanOrEqual(0.24);
    expect(maxHandDrift).toBeLessThan(0.02);
  });

  it('Burpee: executes full competition sequence (deep push-up + airborne vertical jump + overhead reach)', () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const steps = 56;

    let minRibcageY = Infinity;
    let minPushupElbowDeg = 180;
    let maxHandY = -Infinity;
    let maxJumpFootY = -Infinity;
    let minBurpeeKneeY = Infinity;

    for (let i = 0; i < steps; i++) {
      const frame = evaluateExerciseAnimation('burpee', 0, eq, i / steps);
      const solved = rig.updatePose(frame.pose);
      minRibcageY = Math.min(minRibcageY, solved.ribcage.y);
      maxHandY = Math.max(maxHandY, solved.handL.y, solved.handR.y);
      maxJumpFootY = Math.max(maxJumpFootY, Math.min(solved.footL.y, solved.footR.y));
      minBurpeeKneeY = Math.min(minBurpeeKneeY, solved.kneeL.y, solved.kneeR.y);
      if (solved.ribcage.y < 0.42 && solved.handL.y < 0.08) {
        const elDeg = jointAngleDeg(solved.shoulderL, solved.elbowL, solved.handL);
        minPushupElbowDeg = Math.min(minPushupElbowDeg, elDeg);
      }
    }

    expect(minRibcageY).toBeLessThanOrEqual(0.38);
    expect(minPushupElbowDeg).toBeLessThan(115);
    expect(minBurpeeKneeY).toBeGreaterThanOrEqual(0.18); // NEVER kneel on the mat during plank/kick-back/snap-in!
    expect(maxHandY).toBeGreaterThanOrEqual(1.92);
    expect(maxJumpFootY).toBeGreaterThanOrEqual(0.12);
  });

  it("World's Greatest Stretch: performs bent-elbow inside-ankle drop, stacked skyward thoracic rotation, and 3-point mat contact", () => {
    const rig = buildFormaRig(false);
    const eq = buildStudioEquipment(false);
    const steps = 56;

    let minElbowLY = Infinity;
    let elbowAngleAtBottom = 180;
    let maxHandLY = -Infinity;
    let maxTorsoTwistDeg = 0;
    let minRearKneeDeg = 180;

    for (let i = 0; i < steps; i++) {
      const frame = evaluateExerciseAnimation('worlds_greatest_stretch', 0, eq, i / steps);
      const solved = rig.updatePose(frame.pose);

      // Front foot stays inside green mat (width ±0.42m) and planted flat
      expect(Math.abs(solved.footL.x)).toBeLessThan(0.32);
      expect(solved.footL.y).toBeLessThan(0.05);
      // Right support palm stays anchored on mat
      expect(solved.handR.y).toBeLessThan(0.06);
      // Pelvis stays square (not collapsing sideways)
      expect(Math.abs((frame.pose.pelvisRight ?? frame.pose.torsoRight).y)).toBeLessThan(0.15);

      if (solved.elbowL.y < minElbowLY) {
        minElbowLY = solved.elbowL.y;
        elbowAngleAtBottom = jointAngleDeg(solved.shoulderL, solved.elbowL, solved.handL);
      }
      maxHandLY = Math.max(maxHandLY, solved.handL.y);

      const twistDeg = THREE.MathUtils.radToDeg(
        Math.acos(
          THREE.MathUtils.clamp(
            frame.pose.torsoRight
              .clone()
              .normalize()
              .dot(new THREE.Vector3(-1, 0, 0)),
            -1,
            1,
          ),
        ),
      );
      maxTorsoTwistDeg = Math.max(maxTorsoTwistDeg, twistDeg);

      const rearKneeDeg = jointAngleDeg(solved.hipR, solved.kneeR, solved.footR);
      minRearKneeDeg = Math.min(minRearKneeDeg, rearKneeDeg);
    }

    expect(minElbowLY).toBeLessThanOrEqual(0.24);
    expect(elbowAngleAtBottom).toBeLessThan(125); // true bent elbow drop, NOT a straight-arm stick!
    expect(maxHandLY).toBeGreaterThanOrEqual(1.25);
    expect(maxTorsoTwistDeg).toBeGreaterThanOrEqual(55);
    expect(minRearKneeDeg).toBeGreaterThanOrEqual(140); // active straight trailing runner's lunge leg!
  });
});
