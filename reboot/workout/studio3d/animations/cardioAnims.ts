import * as THREE from 'three';
import {
  easeInOut,
  makeStandingBase,
  positionBarBetween,
  positionBattleRopes,
  positionSkiErgCables,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export type CardioAnimId =
  | 'burpee'
  | 'mountain_climber'
  | 'cardio_run'
  | 'cardio_bike'
  | 'cardio_row'
  | 'jump_rope'
  | 'assault_air_bike'
  | 'ski_erg'
  | 'incline_treadmill_walk'
  | 'power_clean'
  | 'barbell_thruster'
  | 'kettlebell_clean_and_press'
  | 'kettlebell_snatch'
  | 'turkish_get_up'
  | 'kettlebell_windmill'
  | 'kettlebell_halo'
  | 'box_jump'
  | 'broad_jump'
  | 'jump_squat'
  | 'split_jump_lunge'
  | 'skater_hop'
  | 'jumping_jack'
  | 'high_knees'
  | 'battle_rope_waves'
  | 'medicine_ball_slam'
  | 'sled_push';

export const CARDIO_ANIMATIONS: Record<CardioAnimId, ExerciseEvaluator> = {
  // 1. BURPEE
  burpee: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    if (t < 0.25) {
      const p = easeInOut(t / 0.25);
      const pose = makeStandingBase(0.88 - p * 0.46, p * 0.85, 0.18);
      pose.handL.set(0.24, 0.82 - p * 0.78, 0.1 + p * 0.28);
      pose.handR.set(-0.24, 0.82 - p * 0.78, 0.1 + p * 0.28);
      pose.handPostureL = p > 0.7 ? 'flat' : 'neutral';
      pose.handPostureR = p > 0.7 ? 'flat' : 'neutral';
      return { pose, phaseIndex: 0, contraction01: p, cycle01 };
    }
    if (t < 0.52) {
      const dip = Math.sin(((t - 0.25) / 0.27) * Math.PI);
      const ang = 0.28 - dip * 0.16;
      const pivotZ = -0.76;
      const pelvis = new THREE.Vector3(
        0,
        0.04 + Math.sin(ang) * 0.82,
        pivotZ + Math.cos(ang) * 0.82,
      );
      const ribcage = new THREE.Vector3(
        0,
        0.04 + Math.sin(ang) * 1.26,
        pivotZ + Math.cos(ang) * 1.26,
      );
      const head = new THREE.Vector3(0, 0.04 + Math.sin(ang) * 1.46, pivotZ + Math.cos(ang) * 1.46);
      return {
        pose: {
          pelvis,
          ribcage,
          head,
          torsoForward: new THREE.Vector3(0, -1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.26, 0.03, 0.46),
          handR: new THREE.Vector3(-0.26, 0.03, 0.46),
          footL: new THREE.Vector3(0.14, 0.03, pivotZ),
          footR: new THREE.Vector3(-0.14, 0.03, pivotZ),
          elbowPoleL: new THREE.Vector3(0.6, 0.5, -0.6).normalize(),
          elbowPoleR: new THREE.Vector3(-0.6, 0.5, -0.6).normalize(),
          kneePoleL: new THREE.Vector3(0, -1, 0),
          kneePoleR: new THREE.Vector3(0, -1, 0),
          footForwardL: new THREE.Vector3(0, -0.8, 0.6).normalize(),
          footForwardR: new THREE.Vector3(0, -0.8, 0.6).normalize(),
          handPostureL: 'flat',
          handPostureR: 'flat',
        },
        phaseIndex: 1,
        contraction01: dip,
        cycle01,
      };
    }
    if (t < 0.75) {
      const p = easeInOut((t - 0.52) / 0.23);
      const pose = makeStandingBase(0.44 + p * 0.44, (1 - p) * 0.72, 0.18);
      pose.handL.set(0.24, 0.08 + p * 0.95, 0.34 - p * 0.24);
      pose.handR.set(-0.24, 0.08 + p * 0.95, 0.34 - p * 0.24);
      return { pose, phaseIndex: 2, contraction01: p, cycle01 };
    }
    const j = Math.sin(((t - 0.75) / 0.25) * Math.PI);
    const pose = makeStandingBase(0.88 + j * 0.26, 0, 0.16);
    pose.footL.y = j * 0.24;
    pose.footR.y = j * 0.24;
    pose.handL.set(0.24, 1.38 + j * 0.68, 0.04);
    pose.handR.set(-0.24, 1.38 + j * 0.68, 0.04);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex: 3, contraction01: j, cycle01 };
  },

  // 2. MOUNTAIN CLIMBER
  mountain_climber: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const drive = Math.sin(cycle01 * Math.PI * 2);
    const lIn = Math.max(0, drive);
    const rIn = Math.max(0, -drive);
    const pelvis = new THREE.Vector3(0, 0.42, -0.02);
    const ribcage = new THREE.Vector3(0, 0.52, 0.42);
    const head = new THREE.Vector3(0, 0.56, 0.62);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.03, 0.46),
        handR: new THREE.Vector3(-0.24, 0.03, 0.46),
        footL: new THREE.Vector3(0.14, 0.04 + lIn * 0.1, -0.78 + lIn * 0.72),
        footR: new THREE.Vector3(-0.14, 0.04 + rIn * 0.1, -0.78 + rIn * 0.72),
        elbowPoleL: new THREE.Vector3(0.3, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -0.8, 0.6).normalize(),
        footForwardL: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        footForwardR: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        headForward: new THREE.Vector3(0, -0.85, 0.52).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: Math.abs(drive),
      cycle01,
    };
  },

  // 3. TREADMILL RUN
  cardio_run: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.treadmill.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const bounce = Math.abs(Math.sin(ph)) * 0.07;
    const pose = makeStandingBase(0.98 + bounce, 0.12, 0.13);
    pose.footL.set(0.12, 0.13 + Math.max(0, Math.sin(ph)) * 0.22, Math.cos(ph) * 0.34);
    pose.footR.set(-0.12, 0.13 + Math.max(0, -Math.sin(ph)) * 0.22, -Math.cos(ph) * 0.34);
    pose.handL.set(0.25, 1.16 + Math.sin(ph + Math.PI) * 0.08, 0.18 - Math.cos(ph) * 0.24);
    pose.handR.set(-0.25, 1.16 + Math.sin(ph) * 0.08, 0.18 + Math.cos(ph) * 0.24);
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    eq.treadmillStripes.forEach((s, idx) => {
      const z = ((((-0.6 + idx * 0.38 - cycle01 * 1.52) % 1.52) + 1.52) % 1.52) - 0.72;
      s.position.z = z;
    });
    return { pose, phaseIndex, contraction01: sine, cycle01 };
  },

  // 4. STATIONARY BIKE
  cardio_bike: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.bike.visible = true;
    const ph = cycle01 * Math.PI * 2;
    eq.bikeWheel.rotation.x = ph * 2;
    eq.bikeCranks.rotation.x = -ph;
    eq.bikePedalL.rotation.x = ph;
    eq.bikePedalR.rotation.x = ph;
    const pelvis = new THREE.Vector3(0, 0.84, -0.26);
    const ribcage = new THREE.Vector3(0, 1.18, -0.02);
    const head = new THREE.Vector3(0, 1.36, 0.12);
    const crankR = 0.17;
    const crankY = 0.32;
    const crankZ = 0.06;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.52, 0.85).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 1.02, 0.36),
        handR: new THREE.Vector3(-0.22, 1.02, 0.36),
        footL: new THREE.Vector3(
          0.14,
          crankY + Math.sin(ph) * crankR,
          crankZ + Math.cos(ph) * crankR,
        ),
        footR: new THREE.Vector3(
          -0.14,
          crankY - Math.sin(ph) * crankR,
          crankZ - Math.cos(ph) * crankR,
        ),
        elbowPoleL: new THREE.Vector3(0.3, -0.7, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.7, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.6, 0.8).normalize(),
        headForward: new THREE.Vector3(0, -0.1, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: sine,
      cycle01,
    };
  },

  // 5. ROWING MACHINE (Authentic 1:2 Drive/Recovery Sequencing)
  cardio_row: ({ cycle01, eq }) => {
    eq.rower.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let legDrive: number;
    let hipSwing: number;
    let armPull: number;
    let rowPhase: 0 | 1 | 2 | 3;

    if (t < 0.38) {
      rowPhase = 0;
      legDrive = easeInOut(t / 0.24);
      hipSwing = easeInOut((t - 0.12) / 0.2);
      armPull = easeInOut((t - 0.2) / 0.18);
    } else if (t < 0.46) {
      rowPhase = 1;
      legDrive = 1;
      hipSwing = 1;
      armPull = 1;
    } else {
      rowPhase = t < 0.86 ? 2 : 3;
      armPull = 1 - easeInOut((t - 0.46) / 0.18);
      hipSwing = 1 - easeInOut((t - 0.58) / 0.2);
      legDrive = 1 - easeInOut((t - 0.72) / 0.26);
    }

    const seatZ = 0.16 - legDrive * 0.56;
    const lean = 0.34 - hipSwing * 0.62;
    const pelvis = new THREE.Vector3(0, 0.44, seatZ);
    const ribcage = new THREE.Vector3(
      0,
      0.44 + 0.44 * Math.cos(lean),
      seatZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.44 + 0.64 * Math.cos(lean), seatZ + 0.64 * Math.sin(lean));
    const handleZ = ribcage.z + 0.48 - armPull * 0.38;
    const handleY = 0.64 + armPull * 0.08;
    const handL = new THREE.Vector3(0.16, handleY, handleZ);
    const handR = new THREE.Vector3(-0.16, handleY, handleZ);

    eq.rowerSeat.position.z = seatZ;
    positionBarBetween(eq.rowerHandle, handR, handL);
    updateLinePoints(eq.rowerChain, [
      new THREE.Vector3(0, 0.56, 0.72),
      new THREE.Vector3(0, handleY, handleZ + 0.02),
    ]);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.28, 0.56),
        footR: new THREE.Vector3(-0.14, 0.28, 0.56),
        elbowPoleL: new THREE.Vector3(0.35, -0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.3).normalize(),
        footForwardL: new THREE.Vector3(0, 0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, 0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex: rowPhase,
      contraction01: (legDrive + hipSwing + armPull) / 3,
      cycle01,
    };
  },

  // 6. JUMP ROPE
  jump_rope: ({ cycle01, phaseIndex, eq }) => {
    eq.jumpRopeLine.visible = true;
    eq.jumpRopeHandleL.visible = true;
    eq.jumpRopeHandleR.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const hop = Math.max(0, Math.sin(ph)) * 0.14;
    const pose = makeStandingBase(0.88 + hop, 0, 0.12);
    pose.footL.y = hop;
    pose.footR.y = hop;
    pose.handL.set(0.32, 0.94 + hop * 0.5, 0.16);
    pose.handR.set(-0.32, 0.94 + hop * 0.5, 0.16);

    eq.jumpRopeHandleL.position.copy(pose.handL);
    eq.jumpRopeHandleL.rotation.set(0, -0.18, -0.18);
    eq.jumpRopeHandleR.position.copy(pose.handR);
    eq.jumpRopeHandleR.rotation.set(0, Math.PI + 0.18, 0.18);

    const ropePts: THREE.Vector3[] = [];
    const ropeAng = ph - Math.PI / 2;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = THREE.MathUtils.lerp(-0.4, 0.4, u);
      const arch = Math.sin(u * Math.PI);
      const y = 0.93 + hop * 0.5 + Math.sin(ropeAng) * arch * 0.92;
      const z = 0.17 + Math.cos(ropeAng) * arch * 0.92;
      ropePts.push(new THREE.Vector3(x, Math.max(0.02, y), z));
    }
    updateLinePoints(eq.jumpRopeLine, ropePts);
    return { pose, phaseIndex, contraction01: hop / 0.14, cycle01 };
  },

  // 7. ASSAULT AIR BIKE (Dual Synchronized Push/Pull Arms + Spinning Fan + Pedals)
  assault_air_bike: ({ cycle01, phaseIndex, sine, eq }) => {
    const ab = eq.use('assaultBike');
    const ph = cycle01 * Math.PI * 2;
    ab.fan.rotation.x = ph * 3;
    ab.cranks.rotation.x = -ph;
    ab.pedalL.rotation.x = ph;
    ab.pedalR.rotation.x = ph;

    // Opposite arm swings forward while same-side leg extends
    const armSwing = Math.sin(ph) * 0.28;
    ab.armL.rotation.x = armSwing;
    ab.armR.rotation.x = -armSwing;

    // Exact handle top coordinates rotating around pivot (side * 0.25, 0.44, 0.44)
    const calcHandle = (side: 1 | -1, rotX: number) => {
      const local = new THREE.Vector3(0, 0.72, -0.14).applyAxisAngle(
        new THREE.Vector3(1, 0, 0),
        rotX,
      );
      return new THREE.Vector3(side * 0.25 + local.x, 0.44 + local.y, 0.44 + local.z);
    };

    const pelvis = new THREE.Vector3(0, 0.85, -0.28);
    const ribcage = new THREE.Vector3(0, 1.24, -0.14);
    const head = new THREE.Vector3(0, 1.44, -0.06);
    const crankR = 0.17;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.28, 0.96).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: calcHandle(1, armSwing),
        handR: calcHandle(-1, -armSwing),
        footL: new THREE.Vector3(0.14, 0.32 + Math.sin(ph) * crankR, 0.04 + Math.cos(ph) * crankR),
        footR: new THREE.Vector3(-0.14, 0.32 - Math.sin(ph) * crankR, 0.04 - Math.cos(ph) * crankR),
        elbowPoleL: new THREE.Vector3(0.35, -0.65, -0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.65, -0.68).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.6, 0.8).normalize(),
        headForward: new THREE.Vector3(0, -0.08, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: sine,
      cycle01,
    };
  },

  // 8. SKIERG CONDITIONING PULL (Nordic Double-Pole Tall Reach -> Hinge Pull Past Hips)
  ski_erg: ({ cycle01, depth, phaseIndex, eq }) => {
    const ski = eq.use('skiErg');
    const pull = depth; // 0 = tall overhead catch, 1 = deep explosive hinge sweep past thighs
    const lean = pull * 0.72;
    const pelvisY = 0.96 - pull * 0.18;
    const pelvisZ = -0.14 - pull * 0.18;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.16, 0.05 + (1 - pull) * 0.04, -0.06);
    pose.footR.set(-0.16, 0.05 + (1 - pull) * 0.04, -0.06);

    const handY = 1.84 - pull * 1.24;
    const handZ = 0.24 - pull * 0.42;
    pose.handL.set(0.24, handY, handZ);
    pose.handR.set(-0.24, handY, handZ);
    pose.elbowPoleL.set(0.3, -0.35, -0.88).normalize();
    pose.elbowPoleR.set(-0.3, -0.35, -0.88).normalize();
    pose.headForward = new THREE.Vector3(0, -0.25 * pull, 0.96).normalize();

    positionSkiErgCables(ski, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 9. INCLINE TREADMILL POWER WALK (Tilted Deck + Purposeful Uphill Glute Push-Off)
  incline_treadmill_walk: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.treadmill.visible = true;
    eq.treadmill.rotation.x = -0.13; // realistic ~12% incline grade!
    const ph = cycle01 * Math.PI * 2;
    const stride = Math.cos(ph) * 0.24;
    const pose = makeStandingBase(1.0 + Math.abs(Math.sin(ph)) * 0.03, 0.14, 0.14);
    const beltY = (z: number) => 0.13 + z * 0.13;
    pose.footL.set(0.13, beltY(stride) + Math.max(0, Math.sin(ph)) * 0.1, stride);
    pose.footR.set(-0.13, beltY(-stride) + Math.max(0, -Math.sin(ph)) * 0.1, -stride);
    pose.handL.set(0.25, 1.12 - Math.cos(ph) * 0.04, 0.12 - Math.cos(ph) * 0.22);
    pose.handR.set(-0.25, 1.12 + Math.cos(ph) * 0.04, 0.12 + Math.cos(ph) * 0.22);
    pose.headForward = new THREE.Vector3(0, 0.04, 0.99).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    eq.treadmillStripes.forEach((s, idx) => {
      const z = ((((-0.6 + idx * 0.38 - cycle01 * 0.95) % 1.52) + 1.52) % 1.52) - 0.72;
      s.position.z = z;
    });
    return { pose, phaseIndex, contraction01: sine, cycle01 };
  },

  // 10. BARBELL POWER CLEAN (4-Stage Olympic Lift: Floor Pull -> Triple Ext -> Fast Catch -> Stand)
  power_clean: ({ cycle01, eq }) => {
    eq.barbell.visible = true;
    const t = cycle01;
    let pelvisY: number;
    let lean: number;
    let barY: number;
    let barZ: number;
    let heelLift = 0;
    let shrug = 0;
    let elbowsForward = false;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.3) {
      // First pull from floor to mid-thigh
      const p = easeInOut(t / 0.3);
      pelvisY = 0.62 + p * 0.22;
      lean = 0.85 - p * 0.45;
      barY = 0.24 + p * 0.56;
      barZ = 0.16 - p * 0.02;
      pIdx = 0;
    } else if (t < 0.52) {
      // Second pull: explosive triple extension + high pull!
      const p = easeInOut((t - 0.3) / 0.22);
      pelvisY = 0.84 + p * 0.12;
      lean = 0.4 - p * 0.46;
      barY = 0.8 + p * 0.44;
      barZ = 0.14;
      heelLift = p * 0.08;
      shrug = p * 0.05;
      pIdx = 1;
    } else if (t < 0.72) {
      // Drop under into quarter-squat front-rack catch!
      const p = easeInOut((t - 0.52) / 0.2);
      pelvisY = 0.96 - p * 0.28;
      lean = -0.06 + p * 0.18;
      barY = 1.24 - p * 0.08;
      barZ = 0.14 - p * 0.02;
      elbowsForward = true;
      pIdx = 2;
    } else {
      // Stand tall in front rack & return cleanly
      const p = easeInOut((t - 0.72) / 0.28);
      pelvisY = 0.68 + p * 0.2;
      lean = 0.12 - p * 0.1;
      barY = 1.16 + p * 0.16;
      barZ = 0.12;
      elbowsForward = true;
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.2);
    pose.footL.y = heelLift;
    pose.footR.y = heelLift;
    pose.shoulderLiftL = shrug;
    pose.shoulderLiftR = shrug;
    pose.handL.set(0.32, barY, barZ);
    pose.handR.set(-0.32, barY, barZ);
    if (elbowsForward) {
      pose.elbowPoleL.set(0.16, 0.18, 0.96).normalize();
      pose.elbowPoleR.set(-0.16, 0.18, 0.96).normalize();
    } else {
      pose.elbowPoleL.set(0.75, 0.42, -0.48).normalize();
      pose.elbowPoleR.set(-0.75, 0.42, -0.48).normalize();
    }
    pose.headForward = new THREE.Vector3(0, 0.04, 0.99).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);

    return { pose, phaseIndex: pIdx, contraction01: pIdx === 1 ? 1 : 0.65, cycle01 };
  },

  // 11. BARBELL THRUSTER (Seamless Deep Front Squat -> Overhead Press Lockout)
  barbell_thruster: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.barbell.visible = true;
    const squat = depth; // 1 = deep front squat hole, 0 = overhead lockout!
    const press = Math.max(0, 1 - squat * 1.45); // presses overhead smoothly as hips finish standing
    const pelvisY = 0.88 - squat * 0.36;
    const lean = squat * 0.18;
    const pose = makeStandingBase(pelvisY, lean, 0.21);

    const barY = pose.ribcage.y + 0.04 + press * 0.62;
    const barZ = pose.ribcage.z + 0.14 - press * 0.1;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.elbowPoleL.set(0.24, 0.15 - press * 0.3, 0.92 - press * 0.7).normalize();
    pose.elbowPoleR.set(-0.24, 0.15 - press * 0.3, 0.92 - press * 0.7).normalize();
    pose.headForward = new THREE.Vector3(0, 0.06 * press, 0.99).normalize();

    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: Math.max(squat, press), cycle01 };
  },

  // 12. KETTLEBELL CLEAN & PRESS (Single-Arm Hike -> Rack Clean -> Overhead Press)
  kettlebell_clean_and_press: ({ cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const t = cycle01;
    let lean = 0;
    let pelvisY = 0.88;
    let kbX = -0.22;
    let kbY = 0.56;
    let kbZ = 0.04;
    let kbRotX = 0;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.28) {
      // Hike back & clean up into soft rack
      const p = easeInOut(t / 0.28);
      lean = (1 - p) * 0.75;
      pelvisY = 0.88 - (1 - p) * 0.14;
      kbX = THREE.MathUtils.lerp(-0.08, -0.22, p);
      kbY = THREE.MathUtils.lerp(0.5, 1.24, p);
      kbZ = THREE.MathUtils.lerp(-0.06, 0.18, p);
      kbRotX = (1 - p) * 0.6;
      pIdx = 0;
    } else if (t < 0.42) {
      // Rack pause
      kbX = -0.22;
      kbY = 1.24;
      kbZ = 0.18;
      pIdx = 1;
    } else if (t < 0.76) {
      // Strict overhead press!
      const p = easeInOut((t - 0.42) / 0.34);
      kbX = THREE.MathUtils.lerp(-0.22, -0.24, p);
      kbY = 1.24 + p * 0.66;
      kbZ = THREE.MathUtils.lerp(0.18, 0.02, p);
      pIdx = 2;
    } else {
      // Pull cleanly back to rack & hinge
      const p = easeInOut((t - 0.76) / 0.24);
      lean = p * 0.65;
      pelvisY = 0.88 - p * 0.12;
      kbX = THREE.MathUtils.lerp(-0.24, -0.08, p);
      kbY = THREE.MathUtils.lerp(1.9, 0.54, p);
      kbZ = THREE.MathUtils.lerp(0.02, -0.04, p);
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.handR.set(kbX, kbY, kbZ);
    pose.handL.set(0.36, 0.96 + (pIdx === 2 ? 0.14 : 0), 0.08);
    pose.elbowPoleR.set(-0.35, -0.5, 0.75).normalize();
    pose.handPostureL = 'fist';

    eq.kettlebell.position.set(kbX - 0.02, kbY - 0.04, kbZ - 0.05);
    eq.kettlebell.rotation.set(kbRotX, 0, -0.2);

    return { pose, phaseIndex: pIdx, contraction01: pIdx === 2 ? 1 : 0.6, cycle01 };
  },

  // 13. KETTLEBELL SNATCH (Ballistic Floor-to-Overhead Single-Arm Arc)
  kettlebell_snatch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const snap = 1 - depth; // 0 = deep hike backswing, 1 = vertical overhead lockout!
    const lean = (1 - snap) * 0.95;
    const pelvisY = 0.88 - (1 - snap) * 0.14;
    const pose = makeStandingBase(pelvisY, lean, 0.24);
    pose.pelvis.z = -(1 - snap) * 0.22;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pose.pelvis.z + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pose.pelvis.z + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();

    const kbX = THREE.MathUtils.lerp(-0.04, -0.22, snap);
    const kbY = 0.48 + snap * 1.44;
    const kbZ = -0.14 + Math.sin(snap * Math.PI) * 0.42 + snap * 0.18;
    pose.handR.set(kbX, kbY, kbZ);
    pose.handL.set(0.36, 0.92 + snap * 0.1, 0.04);
    pose.elbowPoleR.set(-0.5, -0.2, -0.82).normalize();
    pose.handPostureL = 'fist';

    eq.kettlebell.position.set(kbX - 0.02, kbY - 0.03, kbZ - 0.05 * snap);
    eq.kettlebell.rotation.set((1 - snap) * 0.9, 0, -0.15 * snap);

    return { pose, phaseIndex, contraction01: snap, cycle01 };
  },

  // 14. TURKISH GET-UP (4 Iconic Checkpoints: Supine -> Elbow/Hand Bridge -> Half-Kneel -> Stand Tall)
  turkish_get_up: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.kettlebell.visible = true;
    const t = cycle01;
    // Continuous progress u: 0 (supine floor press) -> 0.5 (full standing lockout) -> 1 (back down)
    const u = t < 0.5 ? easeInOut(t / 0.5) : 1 - easeInOut((t - 0.5) / 0.5);
    const pIdx: 0 | 1 | 2 | 3 = t < 0.22 ? 0 : t < 0.4 ? 1 : t < 0.65 ? 2 : 3;

    // Smoothly rise from supine floor (y=0.14) -> half-kneel (y=0.58) -> standing tall (y=0.90)
    const pelvisY = 0.14 + u * 0.74;
    const ribY = 0.16 + u * 1.16;
    const ribZ = THREE.MathUtils.lerp(-0.42, 0, u);
    const pelvisZ = THREE.MathUtils.lerp(0.04, 0, u);
    const headY = ribY + 0.18;
    const headZ = ribZ + (1 - u) * -0.18;

    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, ribY, ribZ);
    const head = new THREE.Vector3(0, headY, headZ);

    // Loaded right arm stays locked vertically toward the ceiling the entire time!
    const handR = new THREE.Vector3(-0.2, ribY + 0.56, ribZ + 0.04);
    // Free left hand braces on floor early, then lifts out for balance in standing
    const handL = new THREE.Vector3(
      0.34 + (1 - u) * 0.14,
      u < 0.45 ? 0.04 : THREE.MathUtils.lerp(0.04, 1.04, (u - 0.45) / 0.55),
      ribZ + 0.08,
    );
    const footR = new THREE.Vector3(-0.18, 0.03, THREE.MathUtils.lerp(0.46, 0.06, u));
    const footL = new THREE.Vector3(0.18, 0.03, THREE.MathUtils.lerp(0.76, -0.06, u));

    // Eyes stay locked upward on the overhead kettlebell!
    const gaze = new THREE.Vector3().subVectors(handR, head).normalize();

    eq.kettlebell.position.set(handR.x - 0.02, handR.y - 0.03, handR.z - 0.04);
    eq.kettlebell.rotation.set(0, 0, -0.15);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1 - u * 0.95, u * 0.95 + 0.15).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.5, -0.3, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.2, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.65, 0.74).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.65, 0.74).normalize(),
        headForward: gaze,
        handPostureL: u < 0.45 ? 'flat' : 'neutral',
      },
      phaseIndex: pIdx,
      contraction01: 0.55 + u * 0.45,
      cycle01,
    };
  },

  // 15. KETTLEBELL WINDMILL (Vertical Locked Bell Overhead + Lateral Hip Hinge to Front Ankle)
  kettlebell_windmill: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const h = depth; // 0 = upright with bell overhead, 1 = deep lateral hinge hand to ankle!
    const sideBend = h * 0.78;
    const pelvis = new THREE.Vector3(-h * 0.14, 0.88 - h * 0.06, -h * 0.1);
    const ribcage = new THREE.Vector3(
      pelvis.x + Math.sin(sideBend) * 0.44,
      pelvis.y + Math.cos(sideBend) * 0.44,
      pelvis.z + h * 0.12,
    );
    const head = new THREE.Vector3(
      pelvis.x + Math.sin(sideBend) * 0.64,
      pelvis.y + Math.cos(sideBend) * 0.64,
      pelvis.z + h * 0.16,
    );
    // Loaded right arm points straight skyward directly over right shoulder
    const handR = new THREE.Vector3(ribcage.x - 0.1, ribcage.y + 0.62, ribcage.z + 0.02);
    // Free left hand slides down left inner leg toward left ankle
    const handL = new THREE.Vector3(0.26 + h * 0.04, 0.84 - h * 0.54, 0.12);
    const gaze = new THREE.Vector3().subVectors(handR, head).normalize();

    eq.kettlebell.position.set(handR.x - 0.02, handR.y - 0.02, handR.z - 0.04);
    eq.kettlebell.rotation.set(0, 0, -0.15);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(h * 0.2, 0.1, 0.96).normalize(),
        torsoRight: new THREE.Vector3(-Math.cos(sideBend), Math.sin(sideBend), 0).normalize(),
        handL,
        handR,
        footL: new THREE.Vector3(0.28, 0, 0.1),
        footR: new THREE.Vector3(-0.26, 0, -0.06),
        elbowPoleL: new THREE.Vector3(0.3, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0, -0.95).normalize(),
        kneePoleL: new THREE.Vector3(0.25, 0.1, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.1, 0.98).normalize(),
        headForward: gaze,
        handPostureL: 'neutral',
      },
      phaseIndex,
      contraction01: h,
      cycle01,
    };
  },

  // 16. KETTLEBELL HALO (Smooth 360° Circular Orbit Around Crown of Head)
  kettlebell_halo: ({ cycle01, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.2);
    const ang = cycle01 * Math.PI * 2;
    const r = 0.25;
    const cx = Math.sin(ang) * r;
    const cz = Math.cos(ang) * r;
    const cy = 1.54 + Math.cos(ang) * -0.05;

    pose.handL.set(cx + 0.09, cy, cz);
    pose.handR.set(cx - 0.09, cy, cz);
    pose.elbowPoleL.set(0.68, -0.25, 0.65).normalize();
    pose.elbowPoleR.set(-0.68, -0.25, 0.65).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);

    eq.kettlebell.position.set(cx, cy + 0.02, cz);
    eq.kettlebell.rotation.set(Math.PI, ang, 0); // inverted bell held by horns!

    return { pose, phaseIndex, contraction01: 0.55 + Math.abs(Math.sin(ang)) * 0.45, cycle01 };
  },

  // 17. PLYOMETRIC BOX JUMP (Countermovement Load -> Launch -> Soft Land Atop Box -> Stand)
  box_jump: ({ cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.52);
    const t = cycle01;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.26) {
      // Countermovement quarter-squat load facing box
      const p = easeInOut(t / 0.26);
      const pose = makeStandingBase(0.88 - p * 0.24, p * 0.42, 0.16);
      pose.pelvis.z = -0.36;
      pose.ribcage.z += -0.36;
      pose.head.z += -0.36;
      pose.footL.set(0.16, 0, -0.32);
      pose.footR.set(-0.16, 0, -0.32);
      pose.handL.set(0.28, 0.78 - p * 0.2, -0.36 - p * 0.34);
      pose.handR.set(-0.28, 0.78 - p * 0.2, -0.36 - p * 0.34);
      pIdx = 0;
      return { pose, phaseIndex: pIdx, contraction01: p * 0.6, cycle01 };
    }
    if (t < 0.56) {
      // Explosive airborne flight arc onto box top (y=0.50, z=0.52)!
      const p = easeInOut((t - 0.26) / 0.3);
      const arc = Math.sin(p * Math.PI);
      const footY = THREE.MathUtils.lerp(0, 0.51, p) + arc * 0.24;
      const footZ = THREE.MathUtils.lerp(-0.32, 0.52, p);
      const pelvisY = THREE.MathUtils.lerp(0.64, 1.14, p) + arc * 0.32;
      const pelvisZ = THREE.MathUtils.lerp(-0.36, 0.48, p);
      const pose = makeStandingBase(pelvisY, 0.22, 0.16);
      pose.pelvis.z = pelvisZ;
      pose.ribcage.z = pelvisZ + 0.08;
      pose.head.z = pelvisZ + 0.12;
      pose.footL.set(0.16, footY, footZ);
      pose.footR.set(-0.16, footY, footZ);
      pose.handL.set(0.26, pelvisY + 0.42 + arc * 0.24, pelvisZ + 0.26);
      pose.handR.set(-0.26, pelvisY + 0.42 + arc * 0.24, pelvisZ + 0.26);
      pIdx = 1;
      return { pose, phaseIndex: pIdx, contraction01: 1, cycle01 };
    }
    if (t < 0.8) {
      // Soft absorb & stand tall atop box!
      const p = easeInOut((t - 0.56) / 0.24);
      const pelvisY = 1.14 + p * 0.24;
      const pose = makeStandingBase(pelvisY, (1 - p) * 0.25, 0.16);
      pose.pelvis.z = 0.5;
      pose.ribcage.z = 0.5 + (1 - p) * 0.1;
      pose.head.z = 0.5 + (1 - p) * 0.14;
      pose.footL.set(0.16, 0.51, 0.52);
      pose.footR.set(-0.16, 0.51, 0.52);
      pose.handL.set(0.26, pelvisY + 0.02, 0.62 - p * 0.08);
      pose.handR.set(-0.26, pelvisY + 0.02, 0.62 - p * 0.08);
      pIdx = 2;
      return { pose, phaseIndex: pIdx, contraction01: 0.7, cycle01 };
    }
    // Controlled step down back to floor start
    const p = easeInOut((t - 0.8) / 0.2);
    const pose = makeStandingBase(THREE.MathUtils.lerp(1.38, 0.88, p), 0.08, 0.16);
    const z = THREE.MathUtils.lerp(0.5, -0.34, p);
    const fy = THREE.MathUtils.lerp(0.51, 0, p);
    pose.pelvis.z = z;
    pose.ribcage.z = z + 0.03;
    pose.head.z = z + 0.04;
    pose.footL.set(0.16, fy, z + 0.02);
    pose.footR.set(-0.16, fy, z + 0.02);
    pose.handL.set(0.26, pose.pelvis.y - 0.04, z + 0.08);
    pose.handR.set(-0.26, pose.pelvis.y - 0.04, z + 0.08);
    pIdx = 3;
    return { pose, phaseIndex: pIdx, contraction01: 0.35, cycle01 };
  },

  // 18. STANDING BROAD JUMP (Horizontal Coil -> Forward Leap -> Quiet Landing)
  broad_jump: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      const pose = makeStandingBase(0.88 - p * 0.28, p * 0.58, 0.18);
      pose.pelvis.z = -0.45;
      pose.ribcage.z += -0.45;
      pose.head.z += -0.45;
      pose.footL.set(0.18, 0, -0.4);
      pose.footR.set(-0.18, 0, -0.4);
      pose.handL.set(0.28, 0.78 - p * 0.18, -0.42 - p * 0.42);
      pose.handR.set(-0.28, 0.78 - p * 0.18, -0.42 - p * 0.42);
      pIdx = 0;
      return { pose, phaseIndex: pIdx, contraction01: p * 0.65, cycle01 };
    }
    if (t < 0.6) {
      const p = easeInOut((t - 0.28) / 0.32);
      const arc = Math.sin(p * Math.PI);
      const z = THREE.MathUtils.lerp(-0.42, 0.48, p);
      const pelvisY = 0.66 + arc * 0.42;
      const pose = makeStandingBase(pelvisY, 0.34 - arc * 0.16, 0.18);
      pose.pelvis.z = z;
      pose.ribcage.z = z + 0.14;
      pose.head.z = z + 0.2;
      pose.footL.set(0.18, arc * 0.32, z - 0.14 + p * 0.22);
      pose.footR.set(-0.18, arc * 0.32, z - 0.14 + p * 0.22);
      pose.handL.set(0.26, pelvisY + 0.34, z + 0.34);
      pose.handR.set(-0.26, pelvisY + 0.34, z + 0.34);
      pIdx = p < 0.5 ? 1 : 2;
      return { pose, phaseIndex: pIdx, contraction01: 1, cycle01 };
    }
    // Stick landing & step cleanly back
    const p = easeInOut((t - 0.6) / 0.4);
    const z = THREE.MathUtils.lerp(0.48, -0.42, p);
    const pelvisY = THREE.MathUtils.lerp(0.64, 0.88, Math.min(1, p * 2));
    const pose = makeStandingBase(pelvisY, (1 - Math.min(1, p * 2)) * 0.35, 0.18);
    pose.pelvis.z = z;
    pose.ribcage.z = z + 0.08 * (1 - p);
    pose.head.z = z + 0.1 * (1 - p);
    pose.footL.set(0.18, 0, z);
    pose.footR.set(-0.18, 0, z);
    pose.handL.set(0.26, pelvisY + 0.04, z + 0.16);
    pose.handR.set(-0.26, pelvisY + 0.04, z + 0.16);
    pIdx = 3;
    return { pose, phaseIndex: pIdx, contraction01: 0.55, cycle01 };
  },

  // 19. BODYWEIGHT JUMP SQUAT (Reactive Deep Load -> Vertical Triple Extension Takeoff)
  jump_squat: ({ cycle01 }) => {
    const t = cycle01;
    let pelvisY: number;
    let footY = 0;
    let lean = 0;
    let armY = 0.86;
    let armZ = 0.08;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.34) {
      const p = easeInOut(t / 0.34);
      pelvisY = 0.88 - p * 0.34;
      lean = p * 0.3;
      armY = 0.86 - p * 0.24;
      armZ = 0.08 - p * 0.34;
      pIdx = 0;
    } else if (t < 0.68) {
      const p = (t - 0.34) / 0.34;
      const air = Math.sin(p * Math.PI);
      pelvisY = 0.88 + air * 0.34;
      footY = air * 0.3;
      lean = 0.04;
      armY = 0.86 + air * 0.96;
      armZ = 0.14;
      pIdx = p < 0.45 ? 1 : 2;
    } else {
      const p = easeInOut((t - 0.68) / 0.32);
      pelvisY = 0.88 - Math.sin(p * Math.PI) * 0.18;
      lean = Math.sin(p * Math.PI) * 0.2;
      armY = 0.88;
      armZ = 0.16;
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.2);
    pose.footL.y = footY;
    pose.footR.y = footY;
    pose.handL.set(0.26, armY, armZ);
    pose.handR.set(-0.26, armY, armZ);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex: pIdx, contraction01: footY > 0.04 ? 1 : 0.6, cycle01 };
  },

  // 20. PLYOMETRIC JUMPING LUNGE (Airborne Alternating Scissor Switch)
  split_jump_lunge: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const split = Math.cos(ph); // +1 = left forward, -1 = right forward
    const hop = Math.pow(Math.abs(Math.sin(ph)), 1.4) * 0.26; // peaks right at zero-crossing switch!
    const pelvisY = 0.62 + hop * 1.45;
    const pose = makeStandingBase(pelvisY, 0.08, 0.14);

    pose.footL.set(0.14, hop, split * 0.42);
    pose.footR.set(-0.14, hop, -split * 0.42);
    // Opposing athletic arm drive
    pose.handL.set(0.24, pelvisY + 0.16, -split * 0.28 + 0.06);
    pose.handR.set(-0.24, pelvisY + 0.16, split * 0.28 + 0.06);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';

    return { pose, phaseIndex, contraction01: 0.55 + (hop / 0.26) * 0.45, cycle01 };
  },

  // 21. LATERAL SKATER BOUNDS (Frontal-Plane Single-Leg Leap + Trailing Leg Curtsy Sweep)
  skater_hop: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const xShift = Math.sin(ph) * 0.48; // -0.48 (right side) .. +0.48 (left side)
    const air = Math.pow(Math.abs(Math.cos(ph)), 1.5) * 0.18;
    const onLeft = xShift >= 0;

    const pelvisY = 0.72 + air * 0.9;
    const pose = makeStandingBase(pelvisY, 0.34, 0.14);
    pose.pelvis.x = xShift;
    pose.ribcage.x = xShift;
    pose.head.x = xShift;

    if (onLeft) {
      pose.footL.set(xShift + 0.06, air, 0.04);
      pose.footR.set(xShift + 0.26, 0.16 + air, -0.34); // sweeping neatly behind!
      pose.handL.set(xShift + 0.28, pelvisY + 0.02, -0.2);
      pose.handR.set(xShift - 0.02, pelvisY - 0.04, 0.28);
    } else {
      pose.footR.set(xShift - 0.06, air, 0.04);
      pose.footL.set(xShift - 0.26, 0.16 + air, -0.34);
      pose.handR.set(xShift - 0.28, pelvisY + 0.02, -0.2);
      pose.handL.set(xShift + 0.02, pelvisY - 0.04, 0.28);
    }
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: 0.55 + Math.abs(Math.sin(ph)) * 0.45, cycle01 };
  },

  // 22. JUMPING JACKS (Rhythmic Star-Spread Overhead Clap & Return)
  jumping_jack: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const wide = (1 - Math.cos(ph)) * 0.5; // 0 = narrow, 1 = wide star overhead
    const hop = Math.abs(Math.sin(ph)) * 0.12;
    const pose = makeStandingBase(0.88 + hop, 0, 0.1 + wide * 0.26);
    pose.footL.y = hop;
    pose.footR.y = hop;

    const armAng = wide * Math.PI * 0.92; // 0 (down at sides) -> 165° (overhead clap!)
    const armLen = 0.58;
    const shY = pose.ribcage.y + 0.05;
    pose.handL.set(0.2 + Math.sin(armAng) * armLen, shY - Math.cos(armAng) * armLen, 0.04);
    pose.handR.set(-0.2 - Math.sin(armAng) * armLen, shY - Math.cos(armAng) * armLen, 0.04);
    pose.elbowPoleL.set(0.3, 0, -0.95).normalize();
    pose.elbowPoleR.set(-0.3, 0, -0.95).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: wide, cycle01 };
  },

  // 23. HIGH KNEES SPRINT DRILL (Tall Elastic Pop with Hip-Height Knee Drives)
  high_knees: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const lLift = Math.max(0, Math.sin(ph));
    const rLift = Math.max(0, -Math.sin(ph));
    const pop = Math.abs(Math.sin(ph)) * 0.05;
    const pose = makeStandingBase(0.9 + pop, 0.04, 0.12);

    pose.footL.set(0.13, lLift * 0.46, lLift * 0.18);
    pose.footR.set(-0.13, rLift * 0.46, rLift * 0.18);
    pose.handL.set(0.24, 1.12 + rLift * 0.16, 0.16 + (rLift - lLift) * 0.22);
    pose.handR.set(-0.24, 1.12 + lLift * 0.16, 0.16 + (lLift - rLift) * 0.22);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: Math.max(lLift, rLift), cycle01 };
  },

  // 24. BATTLE ROPE ALTERNATING WAVES (Athletic Half-Squat + Dual Sinusoidal Traveling Waves)
  battle_rope_waves: ({ cycle01, phaseIndex, eq }) => {
    const ropes = eq.use('battleRopes');
    const ph = cycle01 * Math.PI * 4; // energetic twin-wave cadence
    const pose = makeStandingBase(0.72, 0.34, 0.24);
    pose.pelvis.z = -0.34;
    pose.ribcage.z += -0.34;
    pose.head.z += -0.34;
    pose.footL.set(0.24, 0, -0.26);
    pose.footR.set(-0.24, 0, -0.26);

    const waveL = Math.sin(ph);
    const waveR = Math.sin(ph + Math.PI);
    pose.handL.set(0.24, 0.88 + waveL * 0.24, 0.22);
    pose.handR.set(-0.24, 0.88 + waveR * 0.24, 0.22);
    pose.elbowPoleL.set(0.35, -0.65, -0.68).normalize();
    pose.elbowPoleR.set(-0.35, -0.65, -0.68).normalize();
    pose.headForward = new THREE.Vector3(0, -0.08, 0.99).normalize();

    positionBattleRopes(ropes, pose.handL, pose.handR, ph);
    return { pose, phaseIndex, contraction01: 0.72 + Math.abs(waveL) * 0.28, cycle01 };
  },

  // 25. MEDICINE BALL OVERHEAD SLAM (Tall Triple Extension Reach -> Violent Floor Slam)
  medicine_ball_slam: ({ cycle01, eq }) => {
    const ball = eq.use('medicineBall');
    const t = cycle01;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.34) {
      // Hoist slam ball tall skyward onto balls of feet
      const p = easeInOut(t / 0.34);
      const pose = makeStandingBase(0.84 + p * 0.1, (1 - p) * 0.24 - p * 0.08, 0.2);
      pose.footL.y = p * 0.06;
      pose.footR.y = p * 0.06;
      const by = 1.05 + p * 0.96;
      const bz = 0.28 - p * 0.2;
      pose.handL.set(0.15, by, bz);
      pose.handR.set(-0.15, by, bz);
      ball.root.position.set(0, by, bz);
      pIdx = p < 0.6 ? 0 : 1;
      return { pose, phaseIndex: pIdx, contraction01: 0.5 + p * 0.4, cycle01 };
    }
    if (t < 0.64) {
      // Explosive crunch & downward slam into the deck!
      const p = easeInOut((t - 0.34) / 0.3);
      const pose = makeStandingBase(0.94 - p * 0.34, -0.08 + p * 0.84, 0.2);
      const by = Math.max(0.15, 2.01 - p * 1.88);
      const bz = 0.08 + Math.sin(p * Math.PI) * 0.28 + p * 0.22;
      pose.handL.set(0.16, Math.max(0.32, by), bz);
      pose.handR.set(-0.16, Math.max(0.32, by), bz);
      ball.root.position.set(0, by, bz);
      pIdx = 2;
      return { pose, phaseIndex: pIdx, contraction01: 1, cycle01 };
    }
    // Athletic squat scoop & reset
    const p = easeInOut((t - 0.64) / 0.36);
    const pose = makeStandingBase(0.6 + p * 0.24, 0.76 - p * 0.52, 0.2);
    const by = 0.16 + p * 0.89;
    const bz = 0.3 - p * 0.02;
    pose.handL.set(0.15, by, bz);
    pose.handR.set(-0.15, by, bz);
    ball.root.position.set(0, by, bz);
    pIdx = 3;
    return { pose, phaseIndex: pIdx, contraction01: 0.65, cycle01 };
  },

  // 26. PROWLER SLED PUSH (Rigid 45° Sprint Drive Against Vertical Push Poles)
  sled_push: ({ cycle01, phaseIndex, eq }) => {
    const sled = eq.use('prowlerSled');
    const ph = cycle01 * Math.PI * 2;
    const sledZ = 0.56 + Math.sin(ph * 2) * 0.025;
    sled.root.position.set(0, 0, sledZ);

    const lean = 0.76; // crisp 45° sprint acceleration lean
    const pelvis = new THREE.Vector3(0, 0.74, -0.44);
    const ribcage = new THREE.Vector3(
      0,
      0.74 + 0.44 * Math.cos(lean),
      -0.44 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.74 + 0.64 * Math.cos(lean), -0.44 + 0.64 * Math.sin(lean));

    const lDrive = Math.cos(ph);
    const rDrive = -lDrive;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.8, sledZ - 0.34),
        handR: new THREE.Vector3(-0.26, 0.8, sledZ - 0.34),
        footL: new THREE.Vector3(
          0.16,
          0.03 + Math.max(0, Math.sin(ph)) * 0.14,
          -0.68 + lDrive * 0.32,
        ),
        footR: new THREE.Vector3(
          -0.16,
          0.03 + Math.max(0, -Math.sin(ph)) * 0.14,
          -0.68 + rDrive * 0.32,
        ),
        elbowPoleL: new THREE.Vector3(0.3, -0.8, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.8, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 0.94).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 0.94).normalize(),
        headForward: new THREE.Vector3(0, -0.32, 0.94).normalize(),
      },
      phaseIndex,
      contraction01: 0.75 + Math.abs(Math.sin(ph)) * 0.25,
      cycle01,
    };
  },
};
