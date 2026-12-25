import * as THREE from 'three';
import { createCurveTube, createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  buildUpholsteredPad,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

/**
 * Specialty bars, strongman objects and everyday props for leg, carry and core exercises. Nothing
 * shows until `showOddPart` asks for a part, which also puts it back at the origin.
 */
const PARTS = [
  /** Safety squat bar, drawn in the chest's own space (origin at the ribcage, Z forward). */
  'ssb',
  /** Squat bar whose sleeves hang 0.33 m under the shaft; origin at the middle of the shaft. */
  'dropBar',
  /** Yoke whose `crossbar` slides on the uprights. Origin on the floor under the bar. */
  'yoke',
  /** Seat top at 0.5 m, backrest on the -Z side. Origin on the floor under the seat. */
  'chair',
  /** Backpack, drawn in the chest's own space. */
  'pack',
  'keg',
  'stone',
  /** Flat, tapered carry stone that faces Z; origin at its middle. */
  'huskStone',
  /** Canisters hang from the hand: origin at the handle. */
  'canL',
  'canR',
  'ammoCan',
  /** Wooden pinch block with two plates under it; origin at the block. */
  'pinchBlock',
  /** Thick axle with plates; origin at the middle. */
  'axle',
  /** Light bending bar for hung weights. */
  'bambooBar',
  'hoseBundle',
  /** Upright timber; origin at its lower end. */
  'log',
  /** Soft ball to squeeze. */
  'softBall',
  /** Pendulum squat machine; `pendulumArm` turns about its own origin. */
  'pendulum',
  /** Weighted vest plate carrier, drawn in the chest's own space. */
  'vest',
  /** Folded cloth hung from a handle; origin at the hand. */
  'clothL',
  'clothR',
  /** Aerobics step, 0.2 m tall. */
  'stepBench',
  /** Waist-high counter, 0.92 m; its near face is at z = 0. */
  'counter',
  /** Glute-ham bench: knees behind the round pad at z = -0.21, ankles between the rollers. */
  'ghd',
  /** Band loop, one metre long; stretch it with `scale.y`. Origin at the top. */
  'strapL',
  'strapR',
  /** Rubber sleeves that thicken a dumbbell handle; same axes as the dumbbell. */
  'sleeveL',
  'sleeveR',
  /** Low wooden ramp that rises toward +Z from its own origin, 12 degrees. */
  'ramp',
  /** Wall bars behind the figure; the top rung stands out to z = 0 at 2.22 m. */
  'stallBars',
  /** Floor-slider discs, 18 cm across, one for each hand. */
  'sliderL',
  'sliderR',
] as const;

export type OddPart = (typeof PARTS)[number];

export type OddPropsStation = {
  root: THREE.Group;
  crossbar: THREE.Group;
  pendulumArm: THREE.Group;
} & Record<OddPart, THREE.Group>;

/** Pivot of the pendulum squat arm, and where the hips sit relative to it with the legs long. */
export const PENDULUM = {
  pivot: { y: 0.66, z: -1.1 },
  hips: { y: 0.24, z: 1.02 },
  /** Backward tilt of the back pad at the top of the rep. */
  recline: 0.5,
} as const;

const rod = (radius: number, length: number, axis: 'x' | 'y' | 'z' = 'x') => {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 16);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  if (axis === 'z') geometry.rotateX(Math.PI / 2);
  return geometry;
};

const box = (w: number, h: number, d: number, r = 0.01) => createSmoothRoundedBox(w, h, d, r, 2);

type Point = [number, number, number];
const tube = (points: Point[], radius: number) =>
  createCurveTube(
    points.map((p) => new THREE.Vector3(...p)),
    radius,
    40,
    10,
  );

export function buildOddProps(m: EquipmentMaterials): OddPropsStation {
  const root = new THREE.Group();
  const parts = Object.fromEntries(
    PARTS.map((name) => {
      const group = new THREE.Group();
      group.visible = false;
      root.add(group);
      return [name, group];
    }),
  ) as Record<OddPart, THREE.Group>;

  const plates = (parent: THREE.Group, x: number, y = 0, z = 0, radius = 0.21) => {
    for (const s of [-1, 1]) {
      const plate = buildBumperPlate(radius, 0.05, m.plateCoralMat, m.chromeMat);
      plate.position.set(s * x, y, z);
      parent.add(plate);
    }
  };

  const { ssb } = parts;
  const shaft: Point[] = [
    [-0.42, 0, -0.05],
    [-0.33, 0.055, -0.105],
    [-0.22, 0.085, -0.122],
    [0, 0.088, -0.124],
    [0.22, 0.085, -0.122],
    [0.33, 0.055, -0.105],
    [0.42, 0, -0.05],
  ];
  addPart(ssb, tube(shaft, 0.017), m.steelMat);
  addPart(ssb, rod(0.034, 0.24), m.padMat, 0, 0.092, -0.13);
  for (const s of [-1, 1]) {
    addPart(ssb, rod(0.024, 0.42), m.chromeMat, s * 0.62, -0.006, -0.045);
    const arm: Point[] = [
      [s * 0.13, 0.1, -0.12],
      [s * 0.13, 0.135, -0.04],
      [s * 0.13, 0.13, 0.06],
      [s * 0.13, 0.09, 0.16],
      [s * 0.13, 0.05, 0.24],
      [s * 0.13, 0.02, 0.34],
    ];
    addPart(ssb, tube(arm, 0.014), m.steelMat);
    addPart(ssb, tube(arm.slice(0, 4), 0.027), m.padMat);
    addPart(ssb, tube(arm.slice(4), 0.0175), m.rubberMat);
  }
  plates(ssb, 0.68, -0.006, -0.045);

  const { dropBar } = parts;
  addPart(dropBar, rod(0.016, 0.98), m.knurlMat);
  for (const s of [-1, 1]) {
    addPart(dropBar, rod(0.016, 0.36, 'y'), m.chromeMat, s * 0.49, -0.165, 0);
    addPart(dropBar, rod(0.025, 0.32), m.chromeMat, s * 0.64, -0.33, 0);
  }
  plates(dropBar, 0.66, -0.33);

  const { yoke } = parts;
  const crossbar = new THREE.Group();
  addPart(crossbar, rod(0.028, 1.32), m.steelMat);
  yoke.add(crossbar);
  for (const s of [-1, 1]) {
    addPart(yoke, box(0.07, 1.72, 0.07), m.steelDarkMat, s * 0.68, 0.9, 0);
    addPart(yoke, box(0.08, 0.06, 0.96), m.steelDarkMat, s * 0.68, 0.03, 0);
    for (const z of [-0.28, 0.28]) {
      addPart(yoke, rod(0.022, 0.26, 'y'), m.chromeMat, s * 0.68, 0.18, z);
      const stack = buildBumperPlate(0.2, 0.09, m.plateCoralMat, m.chromeMat);
      stack.rotation.z = Math.PI / 2;
      stack.position.set(s * 0.68, 0.11, z);
      yoke.add(stack);
    }
  }
  addPart(yoke, box(1.42, 0.06, 0.06), m.steelDarkMat, 0, 1.74, 0);

  const { chair } = parts;
  addPart(chair, box(0.46, 0.045, 0.44, 0.012), m.woodMat, 0, 0.478, 0);
  for (const x of [-0.2, 0.2]) {
    addPart(chair, box(0.036, 0.46, 0.036, 0.006), m.woodMat, x, 0.23, 0.19);
    addPart(chair, box(0.036, 0.94, 0.036, 0.006), m.woodMat, x, 0.47, -0.2);
  }
  addPart(chair, box(0.46, 0.09, 0.03), m.woodMat, 0, 0.9, -0.2);
  addPart(chair, box(0.4, 0.06, 0.022, 0.008), m.woodMat, 0, 0.7, -0.2);

  const { pack } = parts;
  addPart(pack, box(0.32, 0.46, 0.17, 0.04), m.sandbagMat, 0, -0.06, -0.225);
  addPart(pack, box(0.24, 0.18, 0.06, 0.02), m.padMat, 0, -0.16, -0.325);
  addPart(pack, rod(0.055, 0.36), m.matFloorMat, 0, 0.21, -0.225);
  for (const s of [-1, 1]) {
    const strap: Point[] = [
      [s * 0.115, 0.1, -0.13],
      [s * 0.125, 0.1, -0.03],
      [s * 0.13, 0.06, 0.075],
      [s * 0.145, -0.05, 0.125],
      [s * 0.16, -0.16, 0.095],
      [s * 0.165, -0.2, 0],
      [s * 0.15, -0.21, -0.13],
    ];
    addPart(pack, tube(strap, 0.014), m.stitchMat);
  }

  addPart(parts.keg, new THREE.CylinderGeometry(0.15, 0.15, 0.42, 24), m.chromeMat);
  for (const y of [-0.21, -0.07, 0.07, 0.21]) {
    const hoop = new THREE.TorusGeometry(0.151, 0.012, 8, 28);
    hoop.rotateX(Math.PI / 2);
    addPart(parts.keg, hoop, m.steelMat, 0, y, 0);
  }
  addPart(parts.stone, new THREE.IcosahedronGeometry(0.17, 3), m.steelMat);
  const slab = new THREE.CylinderGeometry(0.2, 0.13, 0.46, 5);
  slab.scale(1, 1, 0.42);
  addPart(parts.huskStone, slab, m.steelMat);

  const canister = (parent: THREE.Group, w: number, h: number, d: number, mat: THREE.Material) => {
    addPart(parent, box(w, h, d, 0.02), mat, 0, -0.085 - h / 2, 0);
    addPart(parent, rod(0.013, d * 0.62, 'z'), m.rubberMat);
    for (const z of [-0.28, 0.28]) {
      addPart(parent, rod(0.01, 0.09, 'y'), m.rubberMat, 0, -0.045, z * d);
    }
  };
  canister(parts.canL, 0.15, 0.36, 0.3, m.swissBallMat);
  canister(parts.canR, 0.15, 0.36, 0.3, m.swissBallMat);
  canister(parts.ammoCan, 0.13, 0.2, 0.3, m.matFloorMat);

  const { pinchBlock } = parts;
  addPart(pinchBlock, box(0.075, 0.1, 0.16, 0.008), m.woodMat, 0, -0.03, 0);
  addPart(pinchBlock, rod(0.008, 0.22, 'y'), m.chromeMat, 0, -0.19, 0);
  addPart(pinchBlock, rod(0.014, 0.14), m.chromeMat, 0, -0.3, 0);
  plates(pinchBlock, 0.045, -0.3, 0, 0.16);

  addPart(parts.axle, rod(0.026, 1.46), m.knurlMat);
  plates(parts.axle, 0.62);
  addPart(parts.bambooBar, rod(0.017, 1.5), m.corkMat);
  for (const x of [-0.6, -0.36, -0.1, 0.1, 0.36, 0.6]) {
    addPart(parts.bambooBar, rod(0.02, 0.012), m.woodMat, x, 0, 0);
  }

  const { hoseBundle } = parts;
  for (const [x, y] of [
    [-0.075, -0.05],
    [0, -0.05],
    [0.075, -0.05],
    [-0.04, 0.035],
    [0.04, 0.035],
  ]) {
    addPart(hoseBundle, rod(0.045, 0.72, 'z'), m.hurdleMat, x, y, 0);
  }
  for (const z of [-0.24, 0.24]) {
    addPart(hoseBundle, box(0.27, 0.2, 0.035, 0.015), m.rubberMat, 0, -0.008, z);
  }

  const timber = new THREE.CylinderGeometry(0.085, 0.062, 2.3, 18);
  timber.translate(0, 1.15, 0);
  addPart(parts.log, timber, m.woodMat);

  addPart(parts.softBall, new THREE.SphereGeometry(0.075, 20, 16), m.swissBallMat);

  // Pendulum squat: floor frame, tilted foot plate, and the arm that carries the back pad.
  const { pendulum } = parts;
  const { pivot, hips, recline } = PENDULUM;
  addPart(pendulum, box(0.12, 0.06, 1.7, 0.012), m.steelDarkMat, 0, 0.03, -0.45);
  addPart(pendulum, box(0.84, 0.06, 0.12, 0.012), m.steelDarkMat, 0, 0.03, -1.1);
  addPart(pendulum, box(0.72, 0.04, 0.6, 0.012), m.plateDarkMat, 0, 0.1, 0.3, -0.3);
  addPart(pendulum, box(0.5, 0.13, 0.06, 0.012), m.steelMat, 0, 0.1, 0.46);
  const pendulumArm = new THREE.Group();
  pendulumArm.position.set(0, pivot.y, pivot.z);
  pendulum.add(pendulumArm);
  addPart(pendulum, rod(0.03, 0.84), m.chromeMat, 0, pivot.y, pivot.z);
  const [c, s] = [Math.cos(recline), Math.sin(recline)];
  /** A point in the arm's space, `up` the back from the hips and `out` in front of it. */
  const onBack = (up: number, out: number): [number, number] => [
    hips.y + up * c + out * s,
    hips.z - up * s + out * c,
  ];
  const pad = buildUpholsteredPad(0.4, 0.08, 0.72, m.padMat, m.padBolsterMat, m.stitchMat);
  const [padY, padZ] = onBack(0.2, -0.155);
  pad.position.set(0, padY, padZ);
  pad.rotation.x = Math.PI / 2 - recline;
  pendulumArm.add(pad);
  for (const side of [-1, 1]) {
    addPart(pendulum, box(0.07, 0.68, 0.09), m.steelMat, side * 0.38, 0.36, pivot.z);
    const beam: Point[] = [
      [side * 0.3, 0, 0],
      [side * 0.27, onBack(0.05, -0.2)[0] - 0.08, onBack(0.05, -0.2)[1] - 0.12],
      [side * 0.16, ...onBack(0.2, -0.215)],
    ];
    addPart(pendulumArm, tube(beam, 0.028), m.steelMat);
    const shoulderPad = buildUpholsteredPad(
      0.11,
      0.07,
      0.2,
      m.padMat,
      m.padBolsterMat,
      m.stitchMat,
    );
    const [y, z] = onBack(0.545, -0.03);
    shoulderPad.position.set(side * 0.165, y, z);
    shoulderPad.rotation.x = -recline;
    pendulumArm.add(shoulderPad);
    addPart(
      pendulumArm,
      rod(0.016, 0.2, 'z'),
      m.rubberMat,
      side * 0.165,
      ...onBack(0.545, 0.15),
      -recline,
    );
    const stack = buildBumperPlate(0.2, 0.08, m.plateCoralMat, m.chromeMat);
    stack.position.set(side * 0.44, 0.05, 0.42);
    pendulumArm.add(stack);
    addPart(pendulumArm, rod(0.022, 0.24), m.chromeMat, side * 0.38, 0.05, 0.42);
  }

  addPart(parts.vest, box(0.27, 0.3, 0.05, 0.02), m.sandbagMat, 0, -0.05, -0.135);
  for (const y of [-0.13, -0.05, 0.03]) {
    addPart(parts.vest, box(0.2, 0.055, 0.03), m.stitchMat, 0, y, -0.16);
  }

  for (const cloth of [parts.clothL, parts.clothR]) {
    addPart(cloth, rod(0.02, 0.16, 'y'), m.towelMat);
    addPart(cloth, box(0.03, 0.12, 0.07, 0.008), m.towelMat, 0, -0.13, 0);
  }

  const { stepBench } = parts;
  addPart(stepBench, box(0.98, 0.08, 0.42, 0.03), m.matFloorMat, 0, 0.16, 0);
  addPart(stepBench, box(0.92, 0.012, 0.36, 0.005), m.rubberMat, 0, 0.196, 0);
  for (const x of [-0.36, 0.36]) {
    addPart(stepBench, box(0.2, 0.12, 0.38, 0.02), m.plateDarkMat, x, 0.06, 0);
  }

  addPart(parts.counter, box(1.1, 0.88, 0.32, 0.012), m.wallMat, 0, 0.44, 0.18);
  addPart(parts.counter, box(1.16, 0.04, 0.38, 0.012), m.woodMat, 0, 0.9, 0.17);

  // Glute-ham bench: split round pad, foot plate and ankle rollers on a low frame.
  const { ghd } = parts;
  addPart(ghd, box(0.1, 0.06, 1.3, 0.012), m.steelDarkMat, 0, 0.03, -0.3);
  for (const z of [-0.88, 0.28])
    addPart(ghd, box(0.7, 0.06, 0.1, 0.012), m.steelDarkMat, 0, 0.03, z);
  addPart(ghd, box(0.09, 0.6, 0.09, 0.012), m.steelMat, 0, 0.34, 0.0);
  addPart(ghd, box(0.09, 0.86, 0.09, 0.012), m.steelMat, 0, 0.47, -0.8);
  for (const x of [-0.14, 0.14]) {
    const pad = new THREE.CylinderGeometry(0.15, 0.15, 0.25, 28);
    pad.rotateZ(Math.PI / 2);
    addPart(ghd, pad, m.padMat, x, 0.655, -0.02);
  }
  addPart(ghd, box(0.46, 0.34, 0.03, 0.008), m.plateDarkMat, 0, 0.88, -0.71);
  addPart(ghd, box(0.06, 0.06, 0.24, 0.008), m.steelMat, 0, 0.72, -0.72);
  addPart(ghd, rod(0.045, 0.44), m.padMat, 0, 0.77, -0.585);
  addPart(ghd, rod(0.045, 0.44), m.padMat, 0, 0.985, -0.585);
  for (const x of [-0.23, 0.23]) {
    addPart(ghd, box(0.03, 0.26, 0.03, 0.006), m.chromeMat, x, 0.877, -0.6);
    addPart(ghd, box(0.03, 0.03, 0.12, 0.006), m.chromeMat, x, 0.877, -0.66);
  }

  for (const strap of [parts.strapL, parts.strapR]) {
    for (const z of [-0.022, 0.022])
      addPart(strap, box(0.008, 1, 0.014, 0.003), m.hurdleMat, 0, -0.5, z);
  }
  for (const sleeve of [parts.sleeveL, parts.sleeveR])
    addPart(sleeve, rod(0.029, 0.105), m.swissBallMat);

  const wedge = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(0.95, 0.95 * Math.tan(0.21)),
  ]);
  const slope = new THREE.ExtrudeGeometry(wedge, { depth: 0.5, bevelEnabled: false });
  slope.rotateY(-Math.PI / 2);
  slope.translate(0.25, 0, 0);
  addPart(parts.ramp, slope, m.woodMat);

  for (const slider of [parts.sliderL, parts.sliderR]) {
    addPart(slider, new THREE.CylinderGeometry(0.09, 0.09, 0.014, 28), m.rubberMat, 0, 0.007, 0);
  }

  const { stallBars } = parts;
  for (const s of [-1, 1]) {
    addPart(stallBars, box(0.05, 2.36, 0.12), m.woodMat, s * 0.46, 1.18, -0.3);
    addPart(stallBars, box(0.05, 0.07, 0.34), m.woodMat, s * 0.46, 2.22, -0.14);
  }
  for (let y = 0.24; y < 2.1; y += 0.14) {
    addPart(stallBars, rod(0.017, 0.92), m.woodMat, 0, y, -0.3);
  }
  addPart(stallBars, rod(0.019, 0.92), m.woodMat, 0, 2.22, 0);

  return { root, crossbar, pendulumArm, ...parts };
}

type HasOddProps = {
  use: (key: 'oddProps') => OddPropsStation;
  built: { oddProps?: OddPropsStation };
};

/** Shows one part at the origin, and hides whatever an earlier frame left behind. */
export function showOddPart(eq: HasOddProps, name: OddPart): THREE.Group {
  const inUse = eq.built.oddProps?.root.visible ?? false;
  const kit = eq.use('oddProps');
  if (!inUse) for (const part of PARTS) kit[part].visible = false;
  const part = kit[name];
  part.visible = true;
  part.position.set(0, 0, 0);
  part.rotation.set(0, 0, 0);
  part.scale.set(1, 1, 1);
  return part;
}
