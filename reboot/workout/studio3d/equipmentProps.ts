import * as THREE from 'three';
import {
  createCurveTube,
  createSmoothRoundedBox,
  loftSmoothProfile,
} from '@/reboot/studio3d/sculptKit';
import {
  addPart,
  buildBumperPlate,
  type EquipmentMaterials,
} from '@/reboot/workout/studio3d/equipmentMaterials';

export type EzBarProp = { root: THREE.Group };
export type TrapBarProp = { root: THREE.Group };
export type LandmineProp = {
  root: THREE.Group;
  bar: THREE.Group;
  basePos: THREE.Vector3;
  tBarHandle: THREE.Group;
  /** Wide yoke past the plates, with overhand grips at `LANDMINE_YOKE_GRIP` along the bar. */
  yoke: THREE.Group;
};
export type PlyoBoxProp = { root: THREE.Group };
export type ResistanceBandProp = { root: THREE.Group; segments: THREE.Mesh[] };
export type MedicineBallProp = { root: THREE.Group };
export type WeightPlateProp = { root: THREE.Group };
export type AbWheelProp = { root: THREE.Group; wheel: THREE.Group };
export type SwissBallProp = { root: THREE.Group };
export type GymRingsProp = {
  root: THREE.Group;
  strapL: THREE.Mesh;
  strapR: THREE.Mesh;
  ringL: THREE.Group;
  ringR: THREE.Group;
};
export type BattleRopesProp = {
  root: THREE.Group;
  ropeL: THREE.Mesh[];
  ropeR: THREE.Mesh[];
};
export type ProwlerSledProp = { root: THREE.Group };
export type FoamRollerProp = { root: THREE.Group };
/** A small towel on the floor that gathers into folds, running from its near edge along +Z. */
export type TowelProp = {
  root: THREE.Group;
  /** 0 = laid flat, 1 = fully scrunched toward the near edge. */
  scrunch: (amount01: number) => void;
};
export type StudioWallProp = { root: THREE.Group };
export type NordicAnchorProp = { root: THREE.Group };
export type TurfTrackProp = {
  root: THREE.Group;
  lane: THREE.Group;
  stripes: THREE.Mesh[];
  grid: THREE.Group;
};
export type AgilityLadderProp = {
  root: THREE.Group;
  rungs: THREE.Mesh[];
};
export type AgilityConesProp = {
  root: THREE.Group;
  cones: THREE.Group[];
};
export type MiniHurdlesProp = {
  root: THREE.Group;
  hurdles: THREE.Group[];
};
export type DotMatProp = {
  root: THREE.Group;
  dots: THREE.Mesh[];
};
export type SlantBoardProp = { root: THREE.Group };
export type ParallettesProp = { root: THREE.Group };
export type BalancePadProp = { root: THREE.Group };
export type MobilityDowelProp = { root: THREE.Group };
export type LacrosseBallProp = { root: THREE.Group };
export type YogaBlockProp = { root: THREE.Group };
export type SandbagProp = { root: THREE.Group };
/** `blocks` are unit cubes; the animation scales each to its size and rests it on the floor. */
export type WoodBlocksProp = { root: THREE.Group; blocks: readonly [THREE.Mesh, THREE.Mesh] };

/** 1. Authentic Cambered EZ-Curl Bar (W-shaped shaft along local X + compact plates) */
export function buildEzBar(m: EquipmentMaterials): EzBarProp {
  const root = new THREE.Group();
  const pts = [
    new THREE.Vector3(-0.48, 0, 0),
    new THREE.Vector3(-0.34, 0, 0),
    new THREE.Vector3(-0.22, 0.036, 0.018),
    new THREE.Vector3(-0.1, -0.022, -0.01),
    new THREE.Vector3(0, 0.02, 0.01),
    new THREE.Vector3(0.1, -0.022, -0.01),
    new THREE.Vector3(0.22, 0.036, 0.018),
    new THREE.Vector3(0.34, 0, 0),
    new THREE.Vector3(0.48, 0, 0),
  ];
  const shaftGeo = createCurveTube(pts, 0.0155, 28, 12);
  addPart(root, shaftGeo, m.chromeMat);

  for (const sx of [-1, 1]) {
    const sleeve = new THREE.CylinderGeometry(0.024, 0.024, 0.24, 16);
    sleeve.rotateZ(Math.PI / 2);
    addPart(root, sleeve, m.chromeMat, sx * 0.56, 0, 0);

    const p1 = buildBumperPlate(0.145, 0.038, m.plateCoralMat, m.chromeMat);
    p1.position.x = sx * 0.52;
    root.add(p1);
    const p2 = buildBumperPlate(0.115, 0.03, m.plateDarkMat, m.chromeMat);
    p2.position.x = sx * 0.568;
    root.add(p2);

    const collar = new THREE.CylinderGeometry(0.034, 0.034, 0.03, 14);
    collar.rotateZ(Math.PI / 2);
    addPart(root, collar, m.stitchMat, sx * 0.608, 0, 0);
  }
  return { root };
}

/** 2. Open-Center Commercial Hex / Trap Bar (standing inside octagonal frame) */
export function buildTrapBar(m: EquipmentMaterials): TrapBarProp {
  const root = new THREE.Group();
  const rX = 0.34;
  const rZ = 0.32;
  const hexPts = [
    new THREE.Vector3(-rX, 0, -0.18),
    new THREE.Vector3(-rX, 0, 0.18),
    new THREE.Vector3(-0.16, 0, rZ),
    new THREE.Vector3(0.16, 0, rZ),
    new THREE.Vector3(rX, 0, 0.18),
    new THREE.Vector3(rX, 0, -0.18),
    new THREE.Vector3(0.16, 0, -rZ),
    new THREE.Vector3(-0.16, 0, -rZ),
    new THREE.Vector3(-rX, 0, -0.18),
  ];
  // Build sturdy tubular hex ring segments
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < hexPts.length - 1; i++) {
    const a = hexPts[i];
    const b = hexPts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, len + 0.012, 12),
      m.steelDarkMat,
    );
    seg.position.lerpVectors(a, b, 0.5);
    seg.quaternion.setFromUnitVectors(up, dir.normalize());
    seg.castShadow = true;
    root.add(seg);
  }
  // Dual raised neutral handles + sleeves + bumper plates on ±X sides
  for (const sx of [-1, 1]) {
    const handle = new THREE.CylinderGeometry(0.017, 0.017, 0.28, 14);
    handle.rotateX(Math.PI / 2);
    addPart(root, handle, m.knurlMat, sx * rX, 0.085, 0);
    for (const sz of [-0.14, 0.14]) {
      addPart(
        root,
        new THREE.CylinderGeometry(0.015, 0.015, 0.09, 10),
        m.steelMat,
        sx * rX,
        0.042,
        sz,
      );
    }
    const sleeve = new THREE.CylinderGeometry(0.025, 0.025, 0.34, 16);
    sleeve.rotateZ(Math.PI / 2);
    addPart(root, sleeve, m.chromeMat, sx * (rX + 0.18), 0, 0);

    const p1 = buildBumperPlate(0.205, 0.052, m.plateCoralMat, m.chromeMat);
    p1.position.x = sx * (rX + 0.1);
    root.add(p1);
    const p2 = buildBumperPlate(0.165, 0.042, m.plateDarkMat, m.chromeMat);
    p2.position.x = sx * (rX + 0.165);
    root.add(p2);
  }
  return { root };
}

/** Grip centres of the landmine yoke, in the bar's own space (either side of the middle). */
export const LANDMINE_YOKE_GRIP = { x: 0.34, z: 1.98 } as const;

/** 3. Commercial Floor Landmine Swivel Post + Pivoting Barbell Sleeve */
export function buildLandmine(m: EquipmentMaterials): LandmineProp {
  const root = new THREE.Group();
  const basePos = new THREE.Vector3(0, 0.08, -0.78);
  // Heavy floor anchor plate + swivel clevis
  addPart(root, createSmoothRoundedBox(0.32, 0.04, 0.32, 0.008, 2), m.steelDarkMat, 0, 0.02, -0.78);
  addPart(root, createSmoothRoundedBox(0.1, 0.1, 0.1, 0.01, 2), m.stitchMat, 0, 0.07, -0.78);

  // Pivoting barbell running along local +Z from origin (0,0,0) at pivot to tip (0,0,1.62)
  const bar = new THREE.Group();
  bar.position.copy(basePos);
  const sleevePivot = new THREE.CylinderGeometry(0.03, 0.03, 0.24, 14);
  sleevePivot.rotateX(Math.PI / 2);
  addPart(bar, sleevePivot, m.steelMat, 0, 0, 0.12);

  const shaft = new THREE.CylinderGeometry(0.016, 0.016, 1.38, 16);
  shaft.rotateX(Math.PI / 2);
  addPart(bar, shaft, m.chromeMat, 0, 0, 0.86);

  const tipSleeve = new THREE.CylinderGeometry(0.026, 0.026, 0.26, 16);
  tipSleeve.rotateX(Math.PI / 2);
  addPart(bar, tipSleeve, m.knurlMat, 0, 0, 1.5);

  // Loaded Olympic bumper plate near the working tip (oriented along Z!)
  const plate = buildBumperPlate(0.18, 0.048, m.plateCoralMat, m.chromeMat);
  plate.rotation.y = Math.PI / 2;
  plate.position.set(0, 0, 1.44);
  bar.add(plate);

  // Toggleable commercial T-Bar V-Grip Row Handle mounted cleanly behind plate (z = 1.24, grips at y = +0.11, x = ±0.11)
  const tBarHandle = new THREE.Group();
  tBarHandle.position.set(0, 0, 1.24);
  const collar = new THREE.CylinderGeometry(0.032, 0.032, 0.1, 14);
  collar.rotateX(Math.PI / 2);
  addPart(tBarHandle, collar, m.steelDarkMat, 0, 0, 0);
  for (const sx of [-1, 1]) {
    addPart(
      tBarHandle,
      createSmoothRoundedBox(0.022, 0.14, 0.024, 0.005, 2),
      m.steelMat,
      sx * 0.055,
      0.06,
      0,
      0,
      0,
      sx * -0.58,
    );
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.15, 14);
    grip.rotateX(Math.PI / 2);
    addPart(tBarHandle, grip, m.rubberMat, sx * 0.105, 0.115, -0.02);
    addPart(
      tBarHandle,
      createSmoothRoundedBox(0.026, 0.026, 0.016, 0.004, 1),
      m.stitchMat,
      sx * 0.105,
      0.115,
      0.058,
    );
  }
  tBarHandle.visible = false;
  bar.add(tBarHandle);

  const yoke = new THREE.Group();
  const { x: gripX, z: gripZ } = LANDMINE_YOKE_GRIP;
  const crossbar = new THREE.CylinderGeometry(0.017, 0.017, gripX * 2 + 0.16, 14);
  crossbar.rotateZ(Math.PI / 2);
  addPart(yoke, crossbar, m.steelMat, 0, 0, 1.62);
  for (const sx of [-1, 1]) {
    addPart(
      yoke,
      createSmoothRoundedBox(0.026, 0.03, gripZ - 1.6, 0.006, 2),
      m.steelMat,
      sx * (gripX + 0.075),
      0,
      (gripZ + 1.62) / 2,
    );
    const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.15, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(yoke, grip, m.rubberMat, sx * gripX, 0, gripZ);
  }
  yoke.visible = false;
  bar.add(yoke);

  root.add(bar);
  return { root, bar, basePos, tBarHandle, yoke };
}

/** 4. Second Competition Kettlebell (for dual-KB exercises like Gorilla Row) */
export function buildExtraKettlebell(m: EquipmentMaterials): THREE.Group {
  const kb = new THREE.Group();
  const kbBodyGeo = loftSmoothProfile(
    [
      { y: -0.195, rx: 0.074, rz: 0.074 },
      { y: -0.174, rx: 0.106, rz: 0.106 },
      { y: -0.115, rx: 0.122, rz: 0.122 },
      { y: -0.055, rx: 0.102, rz: 0.102 },
      { y: -0.022, rx: 0.068, rz: 0.068 },
    ],
    20,
  );
  // Compact enough for the ball to rest behind the forearm in the rack and overhead.
  kbBodyGeo.scale(0.8, 0.8, 0.8);
  addPart(kb, kbBodyGeo, m.plateDarkMat);
  addPart(kb, new THREE.CylinderGeometry(0.056, 0.066, 0.02, 20), m.plateCoralMat, 0, -0.028, 0);
  addPart(kb, new THREE.TorusGeometry(0.066, 0.016, 10, 20, Math.PI), m.chromeMat, 0, -0.016, 0);
  for (const sx of [-0.064, 0.064]) {
    addPart(
      kb,
      new THREE.CylinderGeometry(0.018, 0.024, 0.044, 12),
      m.plateDarkMat,
      sx,
      -0.03,
      0,
      0,
      0,
      sx > 0 ? 0.24 : -0.24,
    );
  }
  return kb;
}

/** 5. Chamfered 3-in-1 Hardwood Plyo Box (top surface at y = 0.50m) */
export function buildPlyoBox(m: EquipmentMaterials): PlyoBoxProp {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.62, 0.5, 0.52, 0.018, 2), m.woodMat, 0, 0.25, 0);
  // Anti-slip top landing mat & coral edge trim
  addPart(
    root,
    createSmoothRoundedBox(0.56, 0.012, 0.46, 0.005, 1),
    m.rubberMat,
    0,
    0.504,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.626, 0.024, 0.526, 0.006, 1),
    m.stitchMat,
    0,
    0.45,
    0,
    0,
    0,
    0,
    false,
    false,
  );
  // Recessed side carry handle slots
  for (const sx of [-0.312, 0.312]) {
    addPart(
      root,
      createSmoothRoundedBox(0.012, 0.06, 0.16, 0.006, 1),
      m.steelDarkMat,
      sx,
      0.32,
      0,
      0,
      0,
      0,
      false,
      false,
    );
  }
  return { root };
}

/** 6. Dynamic Resistance Band (4 reusable cylinder segments bridging arbitrary world points) */
export function buildResistanceBand(m: EquipmentMaterials): ResistanceBandProp {
  const root = new THREE.Group();
  const segments: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 10), m.bandMat);
    seg.castShadow = true;
    seg.visible = false;
    root.add(seg);
    segments.push(seg);
  }
  return { root, segments };
}

/** 7. Commercial Textured Slam / Medicine Ball (radius 0.145m) */
export function buildMedicineBall(m: EquipmentMaterials): MedicineBallProp {
  const root = new THREE.Group();
  addPart(root, new THREE.SphereGeometry(0.145, 22, 16), m.rubberMat);
  addPart(
    root,
    new THREE.TorusGeometry(0.144, 0.009, 8, 24),
    m.stitchMat,
    0,
    0,
    0,
    Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    new THREE.TorusGeometry(0.144, 0.007, 8, 24),
    m.steelMat,
    0,
    0,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  return { root };
}

/** 8. Standalone 20kg Rubber Grip Weight Plate (local face normal along Z) */
export function buildWeightPlate(m: EquipmentMaterials): WeightPlateProp {
  const root = new THREE.Group();
  const pl = buildBumperPlate(0.195, 0.044, m.plateCoralMat, m.chromeMat);
  pl.rotation.y = Math.PI / 2;
  root.add(pl);
  // Grip slot accents
  for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    addPart(
      root,
      createSmoothRoundedBox(0.085, 0.028, 0.048, 0.006, 1),
      m.steelDarkMat,
      Math.cos(ang) * 0.125,
      Math.sin(ang) * 0.125,
      0,
      0,
      0,
      ang + Math.PI / 2,
      false,
      false,
    );
  }
  return { root };
}

/** 9. Dual-Wheel Commercial Ab Roller */
export function buildAbWheel(m: EquipmentMaterials): AbWheelProp {
  const root = new THREE.Group();
  const axle = new THREE.CylinderGeometry(0.014, 0.014, 0.34, 14);
  axle.rotateZ(Math.PI / 2);
  addPart(root, axle, m.chromeMat);
  for (const sx of [-0.12, 0.12]) {
    const grip = new THREE.CylinderGeometry(0.019, 0.019, 0.11, 14);
    grip.rotateZ(Math.PI / 2);
    addPart(root, grip, m.rubberMat, sx, 0, 0);
  }
  const wheel = new THREE.Group();
  for (const wx of [-0.024, 0.024]) {
    const tire = new THREE.CylinderGeometry(0.092, 0.092, 0.032, 22);
    tire.rotateZ(Math.PI / 2);
    addPart(wheel, tire, m.rubberMat, wx, 0, 0);
    const hub = new THREE.CylinderGeometry(0.056, 0.056, 0.036, 18);
    hub.rotateZ(Math.PI / 2);
    addPart(wheel, hub, m.stitchMat, wx, 0, 0, 0, 0, 0, false, true);
  }
  root.add(wheel);
  return { root, wheel };
}

/** 10. 65cm Studio Stability / Swiss Ball */
export function buildSwissBall(m: EquipmentMaterials): SwissBallProp {
  const root = new THREE.Group();
  addPart(root, new THREE.SphereGeometry(0.32, 26, 20), m.swissBallMat);
  for (const ry of [-0.08, 0, 0.08]) {
    const r = Math.sqrt(Math.max(0.01, 0.32 * 0.32 - ry * ry));
    addPart(
      root,
      new THREE.TorusGeometry(r + 0.002, 0.004, 6, 28),
      m.chromeMat,
      0,
      ry,
      0,
      Math.PI / 2,
      0,
      0,
      false,
      false,
    );
  }
  return { root };
}

/** 11. Overhead Gymnastic Rings / Suspension Trainer (TRX) */
export function buildGymRings(m: EquipmentMaterials): GymRingsProp {
  const root = new THREE.Group();
  // High rigging gantry frame
  for (const sx of [-0.66, 0.66]) {
    addPart(root, createSmoothRoundedBox(0.075, 2.38, 0.075, 0.01, 2), m.steelMat, sx, 1.19, 0);
    addPart(
      root,
      createSmoothRoundedBox(0.14, 0.044, 0.72, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.022,
      0,
    );
  }
  addPart(root, createSmoothRoundedBox(1.4, 0.068, 0.068, 0.01, 2), m.steelDarkMat, 0, 2.36, 0);

  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1, 0.007), m.rubberMat);
  const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1, 0.007), m.rubberMat);
  strapL.castShadow = true;
  strapR.castShadow = true;
  root.add(strapL, strapR);

  const makeRing = () => {
    const g = new THREE.Group();
    // Sculpted laminated birch wood Olympic ring (radius 0.11m, tube 0.016m)
    const torus = new THREE.TorusGeometry(0.105, 0.016, 12, 24);
    addPart(g, torus, m.woodMat, 0, 0.105, 0);
    // Strap buckle cuff at top of ring
    addPart(g, createSmoothRoundedBox(0.038, 0.045, 0.036, 0.006, 1), m.stitchMat, 0, 0.21, 0);
    root.add(g);
    return g;
  };
  const ringL = makeRing();
  const ringR = makeRing();

  return { root, strapL, strapR, ringL, ringR };
}

/** 12. Heavy Conditioning Battle Ropes (anchor post + twin 12-segment dynamic wave ropes) */
export function buildBattleRopes(m: EquipmentMaterials): BattleRopesProp {
  const root = new THREE.Group();
  // Weighted anchor post at z = 1.48
  addPart(root, createSmoothRoundedBox(0.32, 0.06, 0.32, 0.01, 2), m.steelDarkMat, 0, 0.03, 1.48);
  addPart(root, new THREE.CylinderGeometry(0.045, 0.052, 0.34, 16), m.stitchMat, 0, 0.19, 1.48);

  const segCount = 12;
  const makeRope = () => {
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 10), m.ropeMat);
      seg.castShadow = true;
      root.add(seg);
      segs.push(seg);
    }
    return segs;
  };
  const ropeL = makeRope();
  const ropeR = makeRope();

  return { root, ropeL, ropeR };
}

/** 13. Heavy Weighted Prowler Push Sled */
export function buildProwlerSled(m: EquipmentMaterials): ProwlerSledProp {
  const root = new THREE.Group();
  // Twin floor skis
  for (const sx of [-0.26, 0.26]) {
    addPart(
      root,
      createSmoothRoundedBox(0.09, 0.032, 0.92, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.016,
      0,
    );
    // Vertical chrome push poles at rear (-Z facing athlete)
    addPart(root, new THREE.CylinderGeometry(0.022, 0.022, 0.96, 14), m.chromeMat, sx, 0.5, -0.34);
    addPart(root, new THREE.CylinderGeometry(0.026, 0.026, 0.24, 14), m.rubberMat, sx, 0.84, -0.34);
  }
  // Cross deck seated cleanly flush onto twin floor skis + center weight horn & bumper plates
  addPart(root, createSmoothRoundedBox(0.6, 0.045, 0.44, 0.008, 2), m.steelMat, 0, 0.052, 0.06);
  addPart(root, new THREE.CylinderGeometry(0.025, 0.025, 0.46, 14), m.chromeMat, 0, 0.292, 0.06);
  for (let i = 0; i < 2; i++) {
    const pl = buildBumperPlate(
      0.2,
      0.052,
      i === 0 ? m.plateCoralMat : m.plateDarkMat,
      m.chromeMat,
    );
    pl.rotation.z = Math.PI / 2;
    pl.position.set(0, 0.102 + i * 0.056, 0.06);
    root.add(pl);
  }
  return { root };
}

/** 14. Sculpted High-Density Mobility Foam Roller */
export function buildFoamRoller(m: EquipmentMaterials): FoamRollerProp {
  const root = new THREE.Group();
  const body = new THREE.CylinderGeometry(0.075, 0.075, 0.48, 22);
  body.rotateZ(Math.PI / 2);
  addPart(root, body, m.foamRollerMat);
  for (const rx of [-0.16, -0.06, 0.06, 0.16]) {
    const ring = new THREE.TorusGeometry(0.076, 0.005, 6, 22);
    ring.rotateY(Math.PI / 2);
    addPart(root, ring, m.matTrimMat, rx, 0, 0, 0, 0, 0, false, true);
  }
  return { root };
}

/** 15. Architectural Studio Wall Panel (for Wall Sit, Wall Angels, HSPU, Ankle Mob, Tibialis) */
export function buildStudioWall(m: EquipmentMaterials): StudioWallProp {
  const root = new THREE.Group();
  addPart(
    root,
    createSmoothRoundedBox(1.54, 2.32, 0.09, 0.016, 2),
    m.wallMat,
    0,
    1.16,
    -0.44,
    0,
    0,
    0,
    false,
    true,
  );
  // Subtle recessed baseboard & vertical calibration accent strip
  addPart(
    root,
    createSmoothRoundedBox(1.56, 0.08, 0.11, 0.008, 1),
    m.steelDarkMat,
    0,
    0.04,
    -0.44,
    0,
    0,
    0,
    false,
    true,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.022, 2.2, 0.01, 0.003, 1),
    m.stitchMat,
    0,
    1.16,
    -0.39,
    0,
    0,
    0,
    false,
    false,
  );
  return { root };
}

/** 16. Commercial Floor-Mounted Nordic Hamstring Ankle Anchor Bench/Roller */
export function buildNordicAnchor(m: EquipmentMaterials): NordicAnchorProp {
  const root = new THREE.Group();
  // Low heavy steel floor base plate
  addPart(
    root,
    createSmoothRoundedBox(0.56, 0.032, 0.24, 0.007, 2),
    m.steelDarkMat,
    0,
    0.016,
    -0.58,
  );
  for (const sx of [-0.24, 0.24]) {
    addPart(
      root,
      createSmoothRoundedBox(0.044, 0.24, 0.052, 0.007, 2),
      m.steelMat,
      sx,
      0.135,
      -0.58,
    );
  }
  const axle = new THREE.CylinderGeometry(0.015, 0.015, 0.5, 12);
  axle.rotateZ(Math.PI / 2);
  addPart(root, axle, m.chromeMat, 0, 0.225, -0.56);
  const roller = new THREE.CylinderGeometry(0.048, 0.048, 0.42, 16);
  roller.rotateZ(Math.PI / 2);
  addPart(root, roller, m.padMat, 0, 0.225, -0.56);
  for (const rx of [-0.212, 0.212]) {
    const cap = new THREE.CylinderGeometry(0.049, 0.049, 0.012, 14);
    cap.rotateZ(Math.PI / 2);
    addPart(root, cap, m.stitchMat, rx, 0.225, -0.56);
  }
  return { root };
}

/** Floor towel for toe scrunches, made of strips that fold up like an accordion. */
export function buildTowel(m: EquipmentMaterials): TowelProp {
  const root = new THREE.Group();
  const stripLength = 0.042;
  const strips = Array.from({ length: 10 }, (_, i) => {
    const strip = new THREE.Mesh(
      createSmoothRoundedBox(0.42, 0.008, stripLength + 0.006, 0.002, 1),
      i === 8 ? m.plateCoralMat : m.towelMat,
    );
    strip.castShadow = true;
    strip.receiveShadow = true;
    root.add(strip);
    return strip;
  });
  const scrunch = (amount01: number) => {
    let z = 0;
    strips.forEach((strip, i) => {
      // The first strips stay flat under the toes; the rest fold up in front of them
      const angle = i < 3 ? 0 : amount01 * 1.05;
      const step = Math.cos(angle) * stripLength;
      strip.position.set(0, 0.006 + (Math.sin(angle) * stripLength) / 2, z + step / 2);
      strip.rotation.x = i % 2 === 0 ? -angle : angle;
      z += step;
    });
  };
  scrunch(0);
  return { root, scrunch };
}

/**
 * 17. Calibrated Athletic Turf Track & Spatial Floor Grid
 * Provides scrolling distance hashes/stripes (for continuous forward/lateral locomotion)
 * and a toggleable 0.5m spatial floor grid with sidelines & center crosshairs.
 */
export function buildTurfTrack(m: EquipmentMaterials): TurfTrackProp {
  const root = new THREE.Group();
  const lane = new THREE.Group();
  // Flat athletic turf strip cleanly above studio floor disk (polygon-offset, zero z-fighting)
  addPart(
    lane,
    new THREE.PlaneGeometry(2.3, 3.6),
    m.turfMat,
    0,
    0.011,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  // Crisp outer sidelines
  for (const sx of [-1.06, 1.06]) {
    addPart(
      lane,
      new THREE.PlaneGeometry(0.036, 3.52),
      m.turfLineMat,
      sx,
      0.012,
      0,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
  }
  // 8 movable distance stripes (spaced 0.45m along Z so animations can scroll continuously)
  const stripes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const stripe = addPart(
      lane,
      new THREE.PlaneGeometry(2.04, 0.03),
      i % 2 === 0 ? m.turfLineMat : m.matTrimMat,
      0,
      0.0125,
      -1.575 + i * 0.45,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
    stripes.push(stripe);
  }
  root.add(lane);

  // Calibrated 0.5m spatial grid overlay (for multi-directional cuts, bounds, jumps & balance)
  const grid = new THREE.Group();
  for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) {
    addPart(
      grid,
      new THREE.PlaneGeometry(x === 0 ? 0.024 : 0.016, 2.8),
      x === 0 ? m.stitchMat : m.turfLineMat,
      x,
      0.013,
      0,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
  }
  for (const z of [-1.0, -0.5, 0, 0.5, 1.0]) {
    addPart(
      grid,
      new THREE.PlaneGeometry(2.2, z === 0 ? 0.024 : 0.016),
      z === 0 ? m.stitchMat : m.turfLineMat,
      0,
      0.013,
      z,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
  }
  grid.visible = false;
  root.add(grid);

  return { root, lane, stripes, grid };
}

/** 18. Flat Speed & Footwork Agility Ladder (7 rungs spaced 0.42m along Z, flush soft strips) */
export function buildAgilityLadder(m: EquipmentMaterials): AgilityLadderProp {
  const root = new THREE.Group();
  for (const sx of [-0.24, 0.24]) {
    addPart(
      root,
      new THREE.PlaneGeometry(0.028, 2.58),
      m.matFloorMat,
      sx,
      0.0135,
      0,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
  }
  const rungs: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const rung = addPart(
      root,
      new THREE.PlaneGeometry(0.5, 0.036),
      m.stitchMat,
      0,
      0.014,
      -1.26 + i * 0.42,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    );
    rungs.push(rung);
  }
  return { root, rungs };
}

/** 19. Five Independently Positionable High-Vis Agility Marker Cones */
export function buildAgilityCones(m: EquipmentMaterials): AgilityConesProp {
  const root = new THREE.Group();
  const cones: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Group();
    addPart(cone, createSmoothRoundedBox(0.16, 0.016, 0.16, 0.005, 1), m.coneMat, 0, 0.008, 0);
    addPart(cone, new THREE.CylinderGeometry(0.018, 0.062, 0.165, 14), m.coneMat, 0, 0.095, 0);
    addPart(
      cone,
      new THREE.CylinderGeometry(0.034, 0.044, 0.032, 14),
      m.turfLineMat,
      0,
      0.115,
      0,
      0,
      0,
      0,
      false,
      true,
    );
    cone.visible = false;
    root.add(cone);
    cones.push(cone);
  }
  return { root, cones };
}

/** 20. Three Independently Positionable Plyometric Speed Mini-Hurdles (height 0.22m) */
export function buildMiniHurdles(m: EquipmentMaterials): MiniHurdlesProp {
  const root = new THREE.Group();
  const hurdles: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Group();
    const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.46, 12);
    bar.rotateZ(Math.PI / 2);
    addPart(h, bar, m.hurdleMat, 0, 0.21, 0);
    for (const sx of [-0.22, 0.22]) {
      addPart(h, new THREE.CylinderGeometry(0.01, 0.01, 0.21, 10), m.hurdleMat, sx, 0.105, 0);
      addPart(h, createSmoothRoundedBox(0.024, 0.018, 0.16, 0.005, 1), m.rubberMat, sx, 0.009, 0);
    }
    h.visible = false;
    root.add(h);
    hurdles.push(h);
  }
  return { root, hurdles };
}

/** 21. 5-Dot Agility & 8-Point Star Excursion / Compass Target Floor Markers */
export function buildDotMat(m: EquipmentMaterials): DotMatProp {
  const root = new THREE.Group();
  addPart(
    root,
    new THREE.CircleGeometry(0.88, 36),
    m.turfMat,
    0,
    0.011,
    0,
    -Math.PI / 2,
    0,
    0,
    false,
    true,
  );
  const coords: [number, number][] = [
    [0, 0],
    [0.36, 0.36],
    [-0.36, 0.36],
    [0.36, -0.36],
    [-0.36, -0.36],
    [0, 0.62],
    [0, -0.62],
    [0.62, 0],
    [-0.62, 0],
  ];
  const dots: THREE.Mesh[] = coords.map(([x, z], idx) =>
    addPart(
      root,
      new THREE.CircleGeometry(idx === 0 ? 0.072 : 0.058, 20),
      idx === 0 ? m.stitchMat : m.turfLineMat,
      x,
      0.0125,
      z,
      -Math.PI / 2,
      0,
      0,
      false,
      true,
    ),
  );
  return { root, dots };
}

/** 22. Commercial 20-Degree Hardwood & Rubber ATG / Tendon Slant Board */
export function buildSlantBoard(m: EquipmentMaterials): SlantBoardProp {
  const root = new THREE.Group();
  addPart(
    root,
    createSmoothRoundedBox(0.46, 0.028, 0.36, 0.006, 2),
    m.woodMat,
    0,
    0.072,
    0,
    0.34,
    0,
    0,
  );
  addPart(
    root,
    createSmoothRoundedBox(0.42, 0.008, 0.33, 0.003, 1),
    m.matFloorMat,
    0,
    0.088,
    0.004,
    0.34,
    0,
    0,
    false,
    true,
  );
  addPart(root, createSmoothRoundedBox(0.46, 0.018, 0.34, 0.005, 1), m.steelDarkMat, 0, 0.009, 0);
  for (const sx of [-0.21, 0.21]) {
    addPart(root, createSmoothRoundedBox(0.026, 0.11, 0.05, 0.005, 1), m.woodMat, sx, 0.065, -0.14);
  }
  return { root };
}

/** 23. Twin Low Calisthenics Parallettes (grip height 0.18m, spacing x = ±0.24m) */
export function buildParallettes(m: EquipmentMaterials): ParallettesProp {
  const root = new THREE.Group();
  for (const sx of [-0.24, 0.24]) {
    const rail = new THREE.CylinderGeometry(0.019, 0.019, 0.44, 16);
    rail.rotateX(Math.PI / 2);
    addPart(root, rail, m.woodMat, sx, 0.18, 0);
    for (const sz of [-0.18, 0.18]) {
      addPart(
        root,
        createSmoothRoundedBox(0.032, 0.16, 0.032, 0.006, 1),
        m.steelDarkMat,
        sx,
        0.09,
        sz,
      );
      addPart(root, createSmoothRoundedBox(0.14, 0.02, 0.044, 0.005, 1), m.rubberMat, sx, 0.01, sz);
    }
  }
  return { root };
}

/** 24. High-Density Foam Proprioceptive Balance Pad (top surface y = 0.056m, soft foam) */
export function buildBalancePad(m: EquipmentMaterials): BalancePadProp {
  const root = new THREE.Group();
  addPart(
    root,
    createSmoothRoundedBox(0.46, 0.056, 0.38, 0.016, 2),
    m.swissBallMat,
    0,
    0.028,
    0,
    0,
    0,
    0,
    true,
    true,
  );
  return { root };
}

/** 25. Lightweight 1.36m Mobility Dowel / PVC Training Stick (shaft along local X) */
export function buildMobilityDowel(m: EquipmentMaterials): MobilityDowelProp {
  const root = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, 1.36, 14);
  shaft.rotateZ(Math.PI / 2);
  addPart(root, shaft, m.woodMat);
  for (const sx of [-0.67, 0.67]) {
    const cap = new THREE.CylinderGeometry(0.016, 0.016, 0.024, 12);
    cap.rotateZ(Math.PI / 2);
    addPart(root, cap, m.stitchMat, sx, 0, 0);
  }
  return { root };
}

/** 26. Textured Trigger-Point Lacrosse / Myofascial Release Ball (radius 0.033m, soft) */
export function buildLacrosseBall(m: EquipmentMaterials): LacrosseBallProp {
  const root = new THREE.Group();
  addPart(root, new THREE.SphereGeometry(0.033, 18, 14), m.stitchMat, 0, 0.033, 0);
  return { root };
}

/** 27. Cork Yoga / Mobility Support Block (soft cork) */
export function buildYogaBlock(m: EquipmentMaterials): YogaBlockProp {
  const root = new THREE.Group();
  addPart(root, createSmoothRoundedBox(0.23, 0.14, 0.15, 0.012, 2), m.corkMat, 0, 0.07, 0);
  return { root };
}

/** 28. Heavy Functional Conditioning Sandbag (soft canvas shell + side neutral grip straps) */
export function buildSandbag(m: EquipmentMaterials): SandbagProp {
  const root = new THREE.Group();
  const body = new THREE.CylinderGeometry(0.115, 0.115, 0.44, 18);
  body.rotateZ(Math.PI / 2);
  addPart(root, body, m.sandbagMat);
  for (const sx of [-0.22, 0.22]) {
    addPart(root, new THREE.SphereGeometry(0.114, 14, 12), m.sandbagMat, sx, 0, 0);
  }
  for (const sx of [-0.14, 0.14]) {
    addPart(root, createSmoothRoundedBox(0.032, 0.02, 0.245, 0.005, 1), m.stitchMat, sx, 0.116, 0);
  }
  return { root };
}

/** 29. Two loose wood blocks that an animation sizes and places: low platforms, pull blocks, wedges. */
export function buildWoodBlocks(m: EquipmentMaterials): WoodBlocksProp {
  const root = new THREE.Group();
  const makeBlock = () => {
    const block = addPart(root, new THREE.BoxGeometry(1, 1, 1), m.woodMat, 0, 0.5, 0);
    addPart(block, new THREE.BoxGeometry(0.94, 0.06, 0.94), m.rubberMat, 0, 0.475, 0);
    return block;
  };
  return { root, blocks: [makeBlock(), makeBlock()] };
}

/**
 * Accessories for press and dip variations. Everything starts hidden: call `showPressKit` with the
 * parts a movement needs, then place them.
 */
export type PressKitProp = {
  root: THREE.Group;
  /** Power rack; move `rack` as a whole and set the height of `pins`. */
  rack: THREE.Group;
  pins: THREE.Group;
  /** Fixed horizontal bar on two posts; set the height of `lowBar` inside it. */
  barStand: THREE.Group;
  lowBar: THREE.Group;
  /** Two-board press block. Its underside is at local y = 0. */
  board: THREE.Group;
  /** Low blocks for hands or feet, 0.24 wide, 0.12 tall, tops at local y = 0.12. */
  blockL: THREE.Group;
  blockR: THREE.Group;
  /** Single links: hang them with `hangChain`. */
  chainL: THREE.Mesh[];
  chainR: THREE.Mesh[];
  /** Bar whose middle bows up over the chest, so the hands can sink below it. Origin at the grips. */
  camberBar: THREE.Group;
  /** Webbing belt with its front ring at local (0, 0, 0.15). */
  belt: THREE.Group;
  /** Strap lying flat across the upper back. */
  backBand: THREE.Group;
};

export type PressKitPart =
  'rack' | 'barStand' | 'board' | 'blocks' | 'chains' | 'camberBar' | 'belt' | 'backBand';

export function buildPressKit(m: EquipmentMaterials): PressKitProp {
  const root = new THREE.Group();
  const rack = new THREE.Group();
  const pins = new THREE.Group();
  for (const sx of [-0.57, 0.57]) {
    addPart(rack, createSmoothRoundedBox(0.07, 0.05, 0.92, 0.008, 2), m.steelDarkMat, sx, 0.025, 0);
    for (const sz of [-0.42, 0.42]) {
      addPart(rack, createSmoothRoundedBox(0.06, 2.1, 0.06, 0.008, 2), m.steelMat, sx, 1.05, sz);
    }
    addPart(rack, createSmoothRoundedBox(0.06, 0.06, 0.9, 0.008, 2), m.steelDarkMat, sx, 2.1, 0);
    const pin = new THREE.CylinderGeometry(0.018, 0.018, 0.98, 14);
    pin.rotateX(Math.PI / 2);
    addPart(pins, pin, m.stitchMat, sx, 0, 0);
  }
  addPart(rack, createSmoothRoundedBox(1.2, 0.06, 0.05, 0.008, 2), m.steelDarkMat, 0, 2.1, -0.42);
  rack.add(pins);

  const barStand = new THREE.Group();
  for (const sx of [-0.62, 0.62]) {
    addPart(
      barStand,
      createSmoothRoundedBox(0.07, 0.05, 0.66, 0.008, 2),
      m.steelDarkMat,
      sx,
      0.025,
      0,
    );
    addPart(barStand, createSmoothRoundedBox(0.06, 1.3, 0.06, 0.008, 2), m.steelMat, sx, 0.66, 0);
  }
  const lowBar = new THREE.Group();
  const railShaft = new THREE.CylinderGeometry(0.018, 0.018, 1.24, 16);
  railShaft.rotateZ(Math.PI / 2);
  addPart(lowBar, railShaft, m.chromeMat);
  for (const sx of [-0.62, 0.62]) {
    addPart(lowBar, createSmoothRoundedBox(0.075, 0.08, 0.075, 0.008, 2), m.steelDarkMat, sx, 0, 0);
  }
  barStand.add(lowBar);

  const board = new THREE.Group();
  addPart(board, createSmoothRoundedBox(0.14, 0.038, 0.32, 0.005, 1), m.woodMat, 0, 0.019, 0);
  addPart(board, createSmoothRoundedBox(0.14, 0.038, 0.32, 0.005, 1), m.woodMat, 0, 0.059, 0);

  const makeBlock = () => {
    const block = new THREE.Group();
    addPart(block, createSmoothRoundedBox(0.24, 0.12, 0.3, 0.012, 2), m.corkMat, 0, 0.06, 0);
    return block;
  };
  const blockL = makeBlock();
  const blockR = makeBlock();

  const makeChain = () => {
    const links: THREE.Mesh[] = [];
    for (let i = 0; i < 26; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0065, 6, 12), m.steelMat);
      link.scale.y = 1.35;
      link.castShadow = true;
      links.push(link);
      root.add(link);
    }
    return links;
  };
  const chainL = makeChain();
  const chainR = makeChain();

  const camberBar = new THREE.Group();
  const bow: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = -0.72 + (1.44 * i) / 40;
    const rise = THREE.MathUtils.smoothstep(0.27 - Math.abs(x), 0, 0.08);
    bow.push(new THREE.Vector3(x, 0.1 * rise, 0));
  }
  addPart(
    camberBar,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bow), 80, 0.016, 12),
    m.chromeMat,
  );
  for (const sx of [-0.675, 0.675]) {
    const plate = buildBumperPlate(0.205, 0.05, m.plateCoralMat, m.chromeMat);
    plate.position.x = sx;
    camberBar.add(plate);
  }

  const belt = new THREE.Group();
  const strap = new THREE.CylinderGeometry(0.148, 0.148, 0.075, 28, 1, true);
  addPart(belt, strap, m.rubberMat).scale.set(1, 1, 0.82);

  const backBand = new THREE.Group();
  addPart(backBand, createSmoothRoundedBox(0.35, 0.05, 0.014, 0.005, 2), m.bandMat);

  root.add(rack, barStand, board, blockL, blockR, camberBar, belt, backBand);
  return {
    root,
    rack,
    pins,
    barStand,
    lowBar,
    board,
    blockL,
    blockR,
    chainL,
    chainR,
    camberBar,
    belt,
    backBand,
  };
}

/** Shows only the named parts of the press kit. */
export function showPressKit(kit: PressKitProp, parts: readonly PressKitPart[]): PressKitProp {
  kit.rack.visible = parts.includes('rack');
  kit.barStand.visible = parts.includes('barStand');
  kit.board.visible = parts.includes('board');
  kit.camberBar.visible = parts.includes('camberBar');
  kit.belt.visible = parts.includes('belt');
  kit.backBand.visible = parts.includes('backBand');
  kit.blockL.visible = parts.includes('blocks');
  kit.blockR.visible = parts.includes('blocks');
  for (const link of [...kit.chainL, ...kit.chainR]) link.visible = false;
  return kit;
}

/**
 * Hangs chain links from `top`. Links that would pass `bottomY` lie heaped on the floor instead,
 * so a chain unloads as the bar comes down.
 */
export function hangChain(links: THREE.Mesh[], top: THREE.Vector3, bottomY: number, count = 26) {
  const pitch = 0.042;
  let onFloor = 0;
  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    link.visible = i < count;
    const y = top.y - pitch * (i + 0.5);
    if (y > bottomY + 0.02) {
      link.position.set(top.x, y, top.z);
      link.rotation.set(0, i % 2 === 0 ? 0 : Math.PI / 2, 0);
    } else {
      const turn = onFloor * 1.9;
      const radius = 0.02 + 0.006 * Math.min(onFloor, 8);
      link.position.set(
        top.x + Math.cos(turn) * radius,
        bottomY + 0.008 + 0.004 * onFloor,
        top.z + Math.sin(turn) * radius,
      );
      link.rotation.set(Math.PI / 2, 0, turn);
      onFloor++;
    }
  }
}
