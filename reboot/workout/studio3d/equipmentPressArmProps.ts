import * as THREE from 'three';
import { createSmoothRoundedBox } from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

/** Gear for presses and arm work. Everything starts hidden: call `showPressArmKit`. */
export type PressArmKitProp = {
  root: THREE.Group;
  /** Bar with parallel handles between two rails; the origin is between the hands. */
  swissBar: THREE.Group;
  /** The same bar with its handles turned about 25 degrees. */
  footballBar: THREE.Group;
  /** Third board, sitting on top of the press kit's two boards. */
  thirdBoard: THREE.Mesh;
  /** Thick sleeves for a bar or a pair of dumbbells, long axis on X. */
  thickGripL: THREE.Mesh;
  thickGripR: THREE.Mesh;
  /** Elastic sleeve for bench presses: a cuff for each upper arm and the web between them. */
  slingCuffL: THREE.Mesh;
  slingCuffR: THREE.Mesh;
  slingWeb: THREE.Mesh[];
  /** Pilates ring in the XY plane with its pads at ±X. */
  magicCircle: THREE.Group;
  /** Low discs that glide on the floor. */
  sliderL: THREE.Mesh;
  sliderR: THREE.Mesh;
  /** Long shaft along Y with the ball at +Y; the origin is the lower hand. */
  maceL: THREE.Group;
  maceR: THREE.Group;
  /** Wooden club along Y, thick end at +Y; the origin is the hand. */
  clubL: THREE.Group;
  clubR: THREE.Group;
  /** Padded limb cuffs, long axis on Y, with the cable ring at +Z. */
  cuffL: THREE.Group;
  cuffR: THREE.Group;
  /** Two uprights and a lintel to press against; the opening is centred on x 0. */
  doorFrame: THREE.Group;
  /** Webbing pieces for towels, belts and loops; lay them with `positionSegmentBetween`. */
  straps: THREE.Mesh[];
  /** Tapered cable handle along X, wide end at -X. */
  coneGrip: THREE.Mesh;
  /** Cambered cable handle along X. */
  ezHandle: THREE.Mesh;
  /** Suspension-trainer handles: a foam bar along X under a webbing triangle. */
  strapHandleL: THREE.Group;
  strapHandleR: THREE.Group;
};

export type PressArmPart =
  | 'swissBar'
  | 'footballBar'
  | 'thirdBoard'
  | 'thickGrips'
  | 'sling'
  | 'magicCircle'
  | 'sliders'
  | 'maceL'
  | 'maceR'
  | 'clubL'
  | 'clubR'
  | 'cuffs'
  | 'doorFrame'
  | 'straps'
  | 'coneGrip'
  | 'ezHandle'
  | 'strapHandles';

/** Distance from the middle of the Swiss and football bars to the handles used for pressing. */
export const SWISS_HALF_WIDTH = 0.23;

export function buildPressArmKit(m: EquipmentMaterials): PressArmKitProp {
  const root = new THREE.Group();
  const add = <T extends THREE.Object3D>(part: T): T => {
    root.add(part);
    return part;
  };

  const makeSwissBar = (turn: number) => {
    const bar = new THREE.Group();
    for (const sz of [-0.075, 0.075]) {
      addPart(bar, createSmoothRoundedBox(0.94, 0.03, 0.026, 0.006, 2), m.chromeMat, 0, 0, sz);
    }
    for (const sx of [-1, 1]) {
      const end = createSmoothRoundedBox(0.03, 0.03, 0.176, 0.006, 2);
      addPart(bar, end, m.chromeMat, sx * 0.47, 0, 0);
      for (const hx of [0.1, SWISS_HALF_WIDTH, 0.35]) {
        const grip = new THREE.CylinderGeometry(0.0155, 0.0155, 0.15 / Math.cos(turn), 14);
        grip.rotateX(Math.PI / 2);
        const material = hx === SWISS_HALF_WIDTH ? m.rubberMat : m.knurlMat;
        addPart(bar, grip, material, sx * hx, 0, 0, 0, sx * -turn, 0);
      }
      const sleeve = new THREE.CylinderGeometry(0.024, 0.024, 0.36, 16);
      sleeve.rotateZ(Math.PI / 2);
      addPart(bar, sleeve, m.chromeMat, sx * 0.65, 0, 0);
      const plate = buildBumperPlate(0.205, 0.05, m.plateCoralMat, m.chromeMat);
      plate.position.x = sx * 0.66;
      bar.add(plate);
    }
    return add(bar);
  };

  const makeThickGrip = () => {
    const geo = new THREE.CylinderGeometry(0.027, 0.027, 0.13, 18);
    geo.rotateZ(Math.PI / 2);
    return add(new THREE.Mesh(geo, m.stitchMat));
  };

  const makeSlingCuff = () =>
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.058, 0.11, 20, 1, true), m.bandMat));
  const slingWeb = Array.from({ length: 3 }, () =>
    add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 1, 0.012), m.bandMat)),
  );

  const magicCircle = new THREE.Group();
  addPart(magicCircle, new THREE.TorusGeometry(0.17, 0.009, 10, 48), m.steelDarkMat);
  for (const sx of [-1, 1]) {
    const pad = createSmoothRoundedBox(0.024, 0.11, 0.055, 0.01, 2);
    addPart(magicCircle, pad, m.stitchMat, sx * 0.17, 0, 0);
  }

  const makeSlider = () =>
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.014, 28), m.stitchMat));

  const makeMace = () => {
    const mace = new THREE.Group();
    addPart(mace, new THREE.CylinderGeometry(0.015, 0.015, 1.02, 16), m.steelMat, 0, 0.36, 0);
    addPart(mace, new THREE.SphereGeometry(0.072, 24, 18), m.plateDarkMat, 0, 0.92, 0);
    addPart(mace, new THREE.CylinderGeometry(0.02, 0.02, 0.02, 14), m.stitchMat, 0, -0.15, 0);
    return add(mace);
  };

  const makeClub = () => {
    const club = new THREE.Group();
    const profile = [
      [0, -0.085],
      [0.024, -0.08],
      [0.024, -0.062],
      [0.0145, -0.05],
      [0.0145, 0.06],
      [0.028, 0.17],
      [0.046, 0.32],
      [0.049, 0.4],
      [0.034, 0.445],
      [0, 0.452],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    addPart(club, new THREE.LatheGeometry(profile, 24), m.woodMat);
    return add(club);
  };

  const makeCuff = () => {
    const cuff = new THREE.Group();
    const trim = new THREE.TorusGeometry(0.047, 0.004, 8, 24);
    const ring = new THREE.TorusGeometry(0.014, 0.004, 8, 16);
    addPart(cuff, new THREE.CylinderGeometry(0.047, 0.044, 0.062, 20, 1, true), m.rubberMat);
    addPart(cuff, trim, m.stitchMat, 0, 0.028, 0, Math.PI / 2);
    addPart(cuff, ring, m.chromeMat, 0, 0, 0.06, 0, Math.PI / 2);
    return add(cuff);
  };

  const doorFrame = new THREE.Group();
  for (const sx of [-1, 1]) {
    const jamb = createSmoothRoundedBox(0.09, 2.1, 0.14, 0.008, 2);
    addPart(doorFrame, jamb, m.woodMat, sx * 0.46, 1.05, 0);
  }
  addPart(doorFrame, createSmoothRoundedBox(1.01, 0.09, 0.14, 0.008, 2), m.woodMat, 0, 2.14, 0);

  const straps = Array.from({ length: 8 }, () =>
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 10), m.stitchMat)),
  );
  const cone = new THREE.CylinderGeometry(0.019, 0.04, 0.15, 22);
  cone.rotateZ(-Math.PI / 2);

  const camber = [
    [-0.27, 0.03],
    [-0.22, 0.036],
    [-0.1, -0.022],
    [0, 0.02],
    [0.1, -0.022],
    [0.22, 0.036],
    [0.27, 0.03],
  ].map(([x, y]) => new THREE.Vector3(x, y, y / 2));
  const ezCurve = new THREE.CatmullRomCurve3(camber);

  const makeStrapHandle = () => {
    const handle = new THREE.Group();
    const foam = new THREE.CylinderGeometry(0.018, 0.018, 0.15, 16);
    foam.rotateZ(Math.PI / 2);
    addPart(handle, foam, m.rubberMat);
    for (const sx of [-1, 1]) {
      const web = new THREE.CylinderGeometry(0.007, 0.007, Math.hypot(0.078, 0.21), 8);
      addPart(handle, web, m.stitchMat, sx * 0.039, 0.105, 0, 0, 0, sx * Math.atan2(0.078, 0.21));
    }
    return add(handle);
  };

  const board = createSmoothRoundedBox(0.14, 0.038, 0.32, 0.005, 1);
  const kit: PressArmKitProp = {
    root,
    swissBar: makeSwissBar(0),
    footballBar: makeSwissBar(0.44),
    thirdBoard: add(new THREE.Mesh(board, m.woodMat)),
    thickGripL: makeThickGrip(),
    thickGripR: makeThickGrip(),
    slingCuffL: makeSlingCuff(),
    slingCuffR: makeSlingCuff(),
    slingWeb,
    magicCircle: add(magicCircle),
    sliderL: makeSlider(),
    sliderR: makeSlider(),
    maceL: makeMace(),
    maceR: makeMace(),
    clubL: makeClub(),
    clubR: makeClub(),
    cuffL: makeCuff(),
    cuffR: makeCuff(),
    doorFrame: add(doorFrame),
    straps,
    coneGrip: add(new THREE.Mesh(cone, m.rubberMat)),
    ezHandle: add(new THREE.Mesh(new THREE.TubeGeometry(ezCurve, 28, 0.0155, 12), m.chromeMat)),
    strapHandleL: makeStrapHandle(),
    strapHandleR: makeStrapHandle(),
  };
  root.traverse((part) => {
    if (part instanceof THREE.Mesh) part.castShadow = true;
  });
  return showPressArmKit(kit, []);
}

/** Shows only the named parts of the press and arm kit. */
export function showPressArmKit(
  kit: PressArmKitProp,
  parts: readonly PressArmPart[],
): PressArmKitProp {
  kit.swissBar.visible = parts.includes('swissBar');
  kit.footballBar.visible = parts.includes('footballBar');
  kit.thirdBoard.visible = parts.includes('thirdBoard');
  kit.thickGripL.visible = kit.thickGripR.visible = parts.includes('thickGrips');
  kit.slingCuffL.visible = kit.slingCuffR.visible = parts.includes('sling');
  for (const web of kit.slingWeb) web.visible = parts.includes('sling');
  kit.magicCircle.visible = parts.includes('magicCircle');
  kit.sliderL.visible = kit.sliderR.visible = parts.includes('sliders');
  kit.maceL.visible = parts.includes('maceL');
  kit.maceR.visible = parts.includes('maceR');
  kit.clubL.visible = parts.includes('clubL');
  kit.clubR.visible = parts.includes('clubR');
  kit.cuffL.visible = kit.cuffR.visible = parts.includes('cuffs');
  kit.doorFrame.visible = parts.includes('doorFrame');
  // Straps appear one by one as they are laid
  for (const strap of kit.straps) strap.visible = false;
  kit.coneGrip.visible = parts.includes('coneGrip');
  kit.ezHandle.visible = parts.includes('ezHandle');
  kit.strapHandleL.visible = kit.strapHandleR.visible = parts.includes('strapHandles');
  return kit;
}
