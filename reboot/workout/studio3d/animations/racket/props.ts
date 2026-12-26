import * as THREE from 'three';
import {
  placeAgilityCones,
  placeMiniHurdles,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { Prop, Stage } from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import {
  positionBandBetween,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionKettlebellRackOrOverhead,
  syncDumbbellToGrip,
  toTowerLocal,
} from '@/reboot/workout/studio3d/poseHelpers';
import { orient } from '@/reboot/workout/studio3d/rigMath';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';

/** Gear for the sport scripts. Every place is in script coordinates (x to the player's right). */

type Spot3 = readonly [x: number, y: number, z: number];
const Y = new THREE.Vector3(0, 1, 0);

/** Racket or paddle in the right hand, following the script's shaft and face directions. */
export const racket =
  (kind: 'tennisRacket' | 'pickleballPaddle'): Prop =>
  ({ eq, hand, shaft, face }) => {
    if (!shaft || !face) return;
    const { root } = eq.use(kind);
    // Held near the butt, as players do.
    root.position.copy(hand('r')).addScaledVector(shaft, 0.035);
    orient(root, shaft, face);
  };

/** White lines on the floor: `yaw` 0 lies across the court, 90 runs away from the net. */
export const courtLines =
  (...lines: readonly { x?: number; z?: number; yaw?: number }[]): Prop =>
  ({ eq, at, turn }) => {
    eq.use('courtLines').lines.forEach((line, i) => {
      const spec = lines[i];
      line.visible = !!spec;
      if (!spec) return;
      line.position.copy(at(spec.x ?? 0, 0.012 + i * 0.0005, spec.z ?? 0));
      line.rotation.y = turn(spec.yaw ?? 0);
    });
  };

export const turf: Prop = ({ eq }) => {
  showTurfTrack(eq);
};

export const cones =
  (...spots: readonly (readonly [x: number, z: number])[]): Prop =>
  ({ eq, at }) => {
    placeAgilityCones(
      eq,
      spots.map(([x, z]) => {
        const p = at(x, 0, z);
        return [p.x, p.z] as const;
      }),
    );
  };

export const hurdles =
  (...spots: readonly (readonly [x: number, z: number, yaw: number])[]): Prop =>
  ({ eq, at, turn }) => {
    placeMiniHurdles(
      eq,
      spots.map(([x, z, yaw]) => {
        const p = at(x, 0, z);
        return [p.x, p.z, turn(yaw)] as const;
      }),
    );
  };

export const ladder =
  (yaw = 0, x = 0, z = 0): Prop =>
  ({ eq, at, turn }) => {
    const { root } = eq.use('agilityLadder');
    root.position.copy(at(x, 0, z));
    root.rotation.y = turn(yaw);
  };

/** Wall whose face stands at a place; `yaw` is the direction the player looks at it. */
export const wall =
  (x: number, z: number, yaw: number): Prop =>
  ({ eq, at, turn }) => {
    const { root } = eq.use('studioWall');
    const spin = turn(yaw) + Math.PI;
    root.rotation.y = spin;
    // The wall's own face sits 39 cm behind its origin.
    root.position.copy(at(x, 0, z)).add(new THREE.Vector3(0, 0, 0.39).applyAxisAngle(Y, spin));
  };

/** Medicine ball between the hands, or at the script's `ball` place while it flies. */
export const medicineBall: Prop = ({ eq, hand, ball }) => {
  eq.use('medicineBall').root.position.copy(ball ?? hand('r').lerp(hand('l'), 0.5));
};

export const dumbbells =
  (which: 'both' | 'r' = 'both', thumbs: 'in' | 'up' = 'in'): Prop =>
  ({ eq, pose, right, left }) => {
    if (which === 'r') {
      (left === 'L' ? eq.dumbbellL : eq.dumbbellR).visible = false;
    }
    for (const side of which === 'both' ? [right, left] : [right]) {
      const db = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
      db.visible = true;
      const inward = pose.torsoRight.clone().multiplyScalar(side === 'L' ? 1 : -1);
      syncDumbbellToGrip(pose, side, db, thumbs === 'in' ? inward : Y);
    }
  };

export const rackKettlebell: Prop = ({ eq, pose, left }) => {
  eq.kettlebell.visible = true;
  const { hand, elbow } = solveArm(pose, left);
  const out = pose.torsoRight.clone().multiplyScalar(left === 'L' ? -1 : 1);
  positionKettlebellRackOrOverhead(
    eq.kettlebell,
    hand,
    hand.clone().sub(elbow),
    pose.torsoForward,
    out,
  );
  eq.kettlebell.position.addScaledVector(out, 0.065).addScaledVector(pose.torsoForward, 0.045);
};

/** Dowel gripped by both hands, sticking out further past the left one when asked. */
export const paddleShaft =
  (pastLeft = 0): Prop =>
  ({ eq, pose, right, hand }) => {
    const { root } = eq.use('mobilityDowel');
    const [r, l] = [hand('r'), hand('l')];
    positionBarBetween(root, r, l);
    const along = l.clone().sub(r).normalize();
    root.position.addScaledVector(along, pastLeft);
    const axis = right === 'R' ? along : along.clone().negate();
    pose.handGripAxisL = axis.clone();
    pose.handGripAxisR = axis;
  };

// ---------------------------------------------------------------------------
// Bands and cables
// ---------------------------------------------------------------------------

function waist({ pose }: Stage, toward: THREE.Vector3) {
  const pull = toward.clone().sub(pose.pelvis).setY(0).normalize();
  const across = new THREE.Vector3(pull.z, 0, -pull.x);
  const around = (sideways: number, along: number) =>
    pose.pelvis
      .clone()
      .addScaledVector(across, sideways)
      .addScaledVector(pull, along)
      .setY(pose.pelvis.y + 0.07);
  return [around(0.178, 0.03), around(0, -0.178), around(-0.178, 0.03)];
}

/** Band from a post to the hand, to both hands, or looped round the waist. */
export const postBand =
  (anchor: Spot3, to: 'r' | 'l' | 'both' | 'waist' = 'r'): Prop =>
  (stage) => {
    const { eq, at, hand } = stage;
    const [x, y, z] = anchor;
    const post = eq.use('bandPost');
    post.root.position.copy(at(x, 0, z));
    const inward = post.root.position.clone().negate().normalize();
    post.root.rotation.y = Math.atan2(-inward.x, -inward.z);
    post.strap.position.y = y;
    const ring = at(x, y, z).addScaledVector(inward, 0.07);
    const band = eq.use('resistanceBand');
    if (to === 'waist') positionBandBetween(band, [ring, ...waist(stage, ring), ring]);
    else if (to === 'both') positionBandBetween(band, [hand('r'), ring, hand('l')]);
    else positionBandBetween(band, [ring, hand(to)]);
  };

/** Band pinned under a foot and held in the hand. */
export const footBand =
  (foot: 'R' | 'L', to: 'r' | 'l' | 'both' = 'r'): Prop =>
  ({ eq, pose, right, left, hand }) => {
    const side = foot === 'R' ? right : left;
    const from = pose[`foot${side}`]
      .clone()
      .addScaledVector(pose[`footForward${side}`]!, 0.08)
      .setY(0.02);
    const ends = to === 'both' ? [hand('r'), from, hand('l')] : [from, hand(to)];
    positionBandBetween(eq.use('resistanceBand'), ends);
  };

/** Band pulled taut between the fists (double-looped so tension reads clearly). */
export const handBand: Prop = ({ eq, hand }) => {
  const r = hand('r');
  const l = hand('l');
  const off = new THREE.Vector3(0, 0.014, 0);
  positionBandBetween(eq.use('resistanceBand'), [
    r.clone().add(off),
    l.clone().add(off),
    l.clone().sub(off),
    r.clone().sub(off),
  ]);
};

/** Rear-anchored resistance band on a visible post routed cleanly outside the arms to both fists. */
export const backBand: Prop = (stage) => {
  const { eq, pose, at, hand } = stage;
  const [x, y, z] = [0.18, 0.74, -1.14];
  const post = eq.use('bandPost');
  post.root.position.copy(at(x, 0, z));
  const inward = post.root.position.clone().negate().normalize();
  post.root.rotation.y = Math.atan2(-inward.x, -inward.z);
  post.strap.position.y = y;
  const ring = at(x, y, z).addScaledVector(inward, 0.07);
  const toPost = ring.clone().sub(pose.pelvis).setY(0).normalize();
  const across = new THREE.Vector3(toPost.z, 0, -toPost.x);
  const guide = (h: THREE.Vector3) => {
    const s = h.clone().sub(pose.pelvis).dot(across) >= 0 ? 1 : -1;
    return pose.pelvis
      .clone()
      .addScaledVector(across, s * 0.64)
      .addScaledVector(toPost, -0.36)
      .setY(0.68);
  };
  const hr = hand('r');
  const hl = hand('l');
  positionBandBetween(eq.use('resistanceBand'), [hr, guide(hr), ring, guide(hl), hl]);
};

/** Cable tower with its pulley above a spot; `yaw` is the direction the player looks at it. */
export const cable =
  (x: number, z: number, yaw: number, pulleyY: number, handle: 'rope' | 'd'): Prop =>
  ({ eq, pose, at, turn, hand }) => {
    const spin = turn(yaw);
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = spin;
    eq.cableTower.position
      .copy(at(x, 0, z))
      .sub(new THREE.Vector3(0, 0, 0.98).applyAxisAngle(Y, spin));
    eq.cableTower.updateMatrixWorld(true);
    const pulley = new THREE.Vector3(0, pulleyY, pulleyY > 1.9 ? 0.76 : 0.98);
    const start = eq.cableTower.localToWorld(pulley.clone());
    const grip = hand('r').lerp(hand('l'), 0.5);
    eq.cableStack.position.y = 0.44 + Math.min(0.6, grip.distanceTo(start) * 0.3);
    if (handle === 'd') {
      positionCableDHandle(eq, pulley, toTowerLocal(eq, grip));
      return;
    }
    const local = toTowerLocal(eq, grip.clone().lerp(start, 0.18));
    positionCableRope(eq, local, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    positionCableStrands(eq.cableStrands, [pulley, local]);
  };
