import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  placeMiniHurdles,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { FrameInfo } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** Distance between the rungs of the agility ladder: one box. */
export const BOX = 0.42;
/** Half the length of the turf lane. */
const LANE_END = 1.75;

/**
 * Turf lane whose cross lines pass by at the speed the athlete travels. `offset` is how far the
 * floor has moved, `spacing` the gap between lines; they must repeat together over a loop.
 */
export function showLane(eq: EquipmentSet, sideways: boolean, offset = 0, spacing = 0.9) {
  const turf = eq.use('turfTrack');
  turf.lane.visible = true;
  turf.grid.visible = false;
  turf.root.rotation.y = sideways ? Math.PI / 2 : 0;
  turf.stripes.forEach((stripe, i) => {
    // Every other stripe has the colour of the turf; park those at the end of the lane.
    const z =
      i % 2 === 0
        ? mod(-1.5 * spacing + (i / 2) * spacing + offset + 2 * spacing, 4 * spacing) - 2 * spacing
        : LANE_END;
    stripe.position.set(0, 0.0035, Math.abs(z) > LANE_END ? LANE_END : z);
  });
}

/** Turf with one line across the middle: along x, or along z when `sideways`. */
export function showLine(eq: EquipmentSet, sideways: boolean) {
  const turf = eq.use('turfTrack');
  turf.lane.visible = true;
  turf.grid.visible = false;
  turf.root.rotation.y = sideways ? Math.PI / 2 : 0;
  turf.stripes.forEach((stripe, i) =>
    stripe.position.set(0, 0.0035, i === 0 ? 0 : i % 2 ? LANE_END : -LANE_END),
  );
}

/** Turf divided into four squares by a line along x and one along z. */
export function showQuarters(eq: EquipmentSet) {
  showLine(eq, false);
  const across = eq.use('turfTrack').stripes[2];
  across.position.set(0, 0.0035, 0);
  across.rotation.z = Math.PI / 2;
}

/** Top of a plyo box at full height. */
const BOX_TOP = 0.51;
export type BoxSpot = readonly [x: number, z: number, top: number];

/** One or two plyo boxes, cut down to the height asked for. */
export const boxes =
  (...spots: readonly BoxSpot[]) =>
  (eq: EquipmentSet) => {
    showTurfTrack(eq, { showLane: false, showGrid: true });
    spots.forEach(([x, z, top], i) => {
      const { root } = eq.use(i === 0 ? 'plyoBox' : 'plyoBoxB');
      root.position.set(x, 0, z);
      root.scale.set(1, top / BOX_TOP, 1);
    });
  };

/** Mini-hurdles `spacing` apart along the way, the first one half a gap ahead of the start. */
export const hurdleRow =
  (spacing: number, first = spacing / 2) =>
  ({ eq, view }: FrameInfo) => {
    const start = view(0, first)[1];
    placeMiniHurdles(
      eq,
      [0, 1, 2].map(
        (i) => [0, mod(start + (i + 1.5) * spacing, 3 * spacing) - 1.5 * spacing, 0] as const,
      ),
    );
  };

/** Lane lines for a drill covering `distance` metres per loop. */
export const runningLane =
  (distance: number, sideways = false) =>
  ({ eq, cycle01 }: FrameInfo) => {
    const lines = Math.max(1, Math.floor(Math.abs(distance) / 0.88 + 1e-6));
    showLane(eq, sideways, -distance * mod(cycle01, 1), Math.abs(distance) / lines);
  };

/** Endless ladder with box 0 at the origin of the course, along z or, `sideways`, along x. */
export const ladder =
  (sideways = false) =>
  ({ eq, view }: FrameInfo) => {
    const turf = eq.use('turfTrack');
    turf.lane.visible = true;
    turf.grid.visible = false;
    turf.root.rotation.y = sideways ? Math.PI / 2 : 0;
    turf.stripes.forEach((stripe, i) =>
      stripe.position.set(0, 0.0035, i % 2 ? LANE_END : -LANE_END),
    );
    const prop = eq.use('agilityLadder');
    const [x, z] = view(0, 0);
    const along = sideways ? x : z;
    prop.root.rotation.y = sideways ? Math.PI / 2 : 0;
    prop.root.position.set(sideways ? 0 : x, 0, sideways ? z : 0);
    prop.rungs.forEach((rung, i) => {
      rung.position.z = mod(along + BOX / 2 + i * BOX + 1.47, 7 * BOX) - 1.47;
    });
  };
