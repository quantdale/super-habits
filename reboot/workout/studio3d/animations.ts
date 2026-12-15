import * as THREE from 'three';
import type { MovementAnimId } from '@/reboot/workout/exerciseLibrary';
import type { RigPose } from '@/reboot/workout/studio3d/mannequin';

export type EquipmentSet = {
  root: THREE.Group;
  hideAll: () => void;
  flatBench: THREE.Group;
  inclineBench: THREE.Group;
  barbell: THREE.Group;
  dumbbellL: THREE.Group;
  dumbbellR: THREE.Group;
  kettlebell: THREE.Group;
  pullupRig: THREE.Group;
  dipBars: THREE.Group;
  cableTower: THREE.Group;
  cableStack: THREE.Mesh;
  cableStrands: THREE.Mesh[];
  cableHandle: THREE.Group;
  floorMat: THREE.Mesh;
  calfBlock: THREE.Mesh;
  legPress: THREE.Group;
  legPressSled: THREE.Group;
  treadmill: THREE.Group;
  treadmillStripes: THREE.Mesh[];
  bike: THREE.Group;
  bikeWheel: THREE.Mesh;
  rower: THREE.Group;
  rowerSeat: THREE.Mesh;
  rowerChain: THREE.Line;
  jumpRopeLine: THREE.Line;
};

export type AnimationFrameOutput = {
  pose: RigPose;
  /** 0..3 index matching ExerciseDemoEntry.phaseLabels */
  phaseIndex: 0 | 1 | 2 | 3;
  /** 0..1 contraction intensity for muscle glow pulse */
  contraction01: number;
  /** 0..1 rep cycle progress */
  cycle01: number;
};

function flatMat(hex: string, roughness = 0.82, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    flatShading: true,
    roughness,
    metalness,
  });
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Athletic rep curve with realistic eccentric / bottom pause / concentric / lockout timing.
 * Returns `depth` in [0..1] (0 = start/top lockout, 1 = bottom/peak stretch or contraction)
 * plus exact phase index [0..3].
 */
function athleticRepCurve(cycle01: number): { depth: number; phaseIndex: 0 | 1 | 2 | 3 } {
  const t = ((cycle01 % 1) + 1) % 1;
  if (t < 0.38) {
    return { depth: easeInOut(t / 0.38), phaseIndex: 0 };
  }
  if (t < 0.5) {
    return { depth: 1, phaseIndex: 1 };
  }
  if (t < 0.84) {
    return { depth: 1 - easeInOut((t - 0.5) / 0.34), phaseIndex: 2 };
  }
  return { depth: 0, phaseIndex: 3 };
}

function positionBarBetween(obj: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  obj.position.lerpVectors(a, b, 0.5);
  const dir = new THREE.Vector3().subVectors(b, a);
  if (dir.lengthSq() < 1e-5) return;
  dir.normalize();
  // Local +X of barbell runs along shaft
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  obj.quaternion.copy(q);
}

function positionCableStrands(strands: THREE.Mesh[], pts: THREE.Vector3[]) {
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  for (let i = 0; i < strands.length; i++) {
    const seg = strands[i];
    if (i + 1 < pts.length) {
      const a = pts[i];
      const b = pts[i + 1];
      dir.subVectors(b, a);
      const len = dir.length();
      if (len > 1e-4) {
        seg.visible = true;
        seg.position.lerpVectors(a, b, 0.5);
        seg.scale.set(1, len, 1);
        seg.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
      } else {
        seg.visible = false;
      }
    } else {
      seg.visible = false;
    }
  }
}

function updateLinePoints(line: THREE.Line, pts: THREE.Vector3[]) {
  const arr = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    arr[i * 3] = pts[i].x;
    arr[i * 3 + 1] = pts[i].y;
    arr[i * 3 + 2] = pts[i].z;
  }
  line.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  line.geometry.attributes.position.needsUpdate = true;
}

/**
 * Builds the minimalist Super Habits low-poly studio podium + all gym equipment props.
 */
export function buildStudioEquipment(isDarkTheme: boolean): EquipmentSet {
  const root = new THREE.Group();

  const steelMat = flatMat('#363E56', 0.55, 0.38);
  const chromeMat = flatMat('#C9D0DB', 0.34, 0.65);
  const padMat = flatMat('#22273A', 0.85, 0.05);
  const plateCoralMat = flatMat('#DF563B', 0.72, 0.08);
  const plateDarkMat = flatMat('#2A3044', 0.78, 0.14);
  const matFloorMat = flatMat(isDarkTheme ? '#2C4A3E' : '#4C8B6E', 0.9, 0.02);
  const woodMat = flatMat('#C49566', 0.84, 0.04);

  // --- PERMANENT ARCHITECTURAL FLOOR PODIUM ---
  const podiumMat = flatMat(isDarkTheme ? '#21273F' : '#EAE1D0', 0.9, 0.02);
  const podiumRimMat = flatMat(isDarkTheme ? '#2D3554' : '#D9CEBA', 0.88, 0.04);
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.86, 0.14, 12), podiumMat);
  podium.position.y = -0.07;
  podium.receiveShadow = true;
  root.add(podium);

  const ring = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.26, 24), podiumRimMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.003;
  ring.receiveShadow = true;
  root.add(ring);

  // --- 1. FLAT BENCH (top surface at y = 0.44, oriented along Z from -0.62 to +0.58) ---
  const flatBench = new THREE.Group();
  const fbPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.22), padMat);
  fbPad.position.set(0, 0.4, -0.02);
  fbPad.castShadow = true;
  fbPad.receiveShadow = true;
  flatBench.add(fbPad);
  const fbSpine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.05), steelMat);
  fbSpine.position.set(0, 0.33, -0.02);
  flatBench.add(fbSpine);
  for (const lz of [-0.46, 0.42]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.07), steelMat);
    leg.position.set(0, 0.17, lz);
    leg.castShadow = true;
    flatBench.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.08), steelMat);
    foot.position.set(0, 0.022, lz);
    foot.castShadow = true;
    flatBench.add(foot);
  }
  root.add(flatBench);

  // --- 2. INCLINE BENCH (32° backrest pad) ---
  const inclineBench = new THREE.Group();
  const ibSeat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.36), padMat);
  ibSeat.position.set(0, 0.4, 0.24);
  ibSeat.rotation.x = -0.18;
  ibSeat.castShadow = true;
  inclineBench.add(ibSeat);
  const ibBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.84), padMat);
  ibBack.position.set(0, 0.68, -0.22);
  ibBack.rotation.x = 0.62;
  ibBack.castShadow = true;
  inclineBench.add(ibBack);
  const ibBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.05), steelMat);
  ibBase.position.set(0, 0.025, 0.0);
  inclineBench.add(ibBase);
  const ibPost1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), steelMat);
  ibPost1.position.set(0, 0.2, 0.24);
  inclineBench.add(ibPost1);
  const ibPost2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), steelMat);
  ibPost2.position.set(0, 0.32, -0.32);
  inclineBench.add(ibPost2);
  root.add(inclineBench);

  // --- 3. BARBELL (shaft along local X, total width 1.82) ---
  const barbell = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.84, 8), chromeMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.castShadow = true;
  barbell.add(shaft);
  for (const side of [-1, 1]) {
    const bigPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.052, 8), plateCoralMat);
    bigPlate.rotation.z = Math.PI / 2;
    bigPlate.position.x = side * 0.68;
    bigPlate.castShadow = true;
    barbell.add(bigPlate);

    const medPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.042, 8),
      plateDarkMat,
    );
    medPlate.rotation.z = Math.PI / 2;
    medPlate.position.x = side * 0.745;
    medPlate.castShadow = true;
    barbell.add(medPlate);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 6), chromeMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 0.62;
    barbell.add(collar);
  }
  root.add(barbell);

  // --- 4. HEX DUMBBELLS (L & R) ---
  const makeDumbbell = () => {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), chromeMat);
    grip.rotation.z = Math.PI / 2;
    g.add(grip);
    for (const s of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.075, 6), plateDarkMat);
      head.rotation.z = Math.PI / 2;
      head.position.x = s * 0.11;
      head.castShadow = true;
      g.add(head);
      const ringCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6),
        plateCoralMat,
      );
      ringCap.rotation.z = Math.PI / 2;
      ringCap.position.x = s * 0.11;
      g.add(ringCap);
    }
    root.add(g);
    return g;
  };
  const dumbbellL = makeDumbbell();
  const dumbbellR = makeDumbbell();

  // --- 5. KETTLEBELL ---
  const kettlebell = new THREE.Group();
  const kbBody = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), plateDarkMat);
  kbBody.position.y = -0.1;
  kbBody.castShadow = true;
  kettlebell.add(kbBody);
  const kbBand = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.032, 8), plateCoralMat);
  kbBand.position.y = -0.02;
  kettlebell.add(kbBand);
  const kbHandle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.017, 6, 10, Math.PI), chromeMat);
  kbHandle.position.y = -0.015;
  kettlebell.add(kbHandle);
  root.add(kettlebell);

  // --- 6. PULL-UP GANTRY ---
  const pullupRig = new THREE.Group();
  for (const sx of [-0.66, 0.66]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.34, 0.075), steelMat);
    post.position.set(sx, 1.17, 0);
    post.castShadow = true;
    pullupRig.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.72), steelMat);
    foot.position.set(sx, 0.022, 0);
    pullupRig.add(foot);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.38, 8), chromeMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 2.22, 0);
  topBar.castShadow = true;
  pullupRig.add(topBar);
  root.add(pullupRig);

  // --- 7. PARALLEL DIP BARS ---
  const dipBars = new THREE.Group();
  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8), chromeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 1.14, 0);
    rail.castShadow = true;
    dipBars.add(rail);
    for (const sz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.14, 0.055), steelMat);
      leg.position.set(sx, 0.57, sz);
      leg.castShadow = true;
      dipBars.add(leg);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.96), steelMat);
    base.position.set(sx, 0.02, 0);
    dipBars.add(base);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.07), steelMat);
  cross.position.set(0, 0.022, -0.4);
  dipBars.add(cross);
  root.add(dipBars);

  // --- 8. CABLE TOWER (at z = +1.08) ---
  const cableTower = new THREE.Group();
  const towerFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.16, 0.055), steelMat);
  towerFrameL.position.set(-0.32, 1.08, 1.08);
  towerFrameL.castShadow = true;
  cableTower.add(towerFrameL);
  const towerFrameR = towerFrameL.clone();
  towerFrameR.position.x = 0.32;
  cableTower.add(towerFrameR);
  const towerCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.16), steelMat);
  towerCap.position.set(0, 2.16, 1.06);
  cableTower.add(towerCap);
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.44), steelMat);
  towerBase.position.set(0, 0.03, 1.08);
  cableTower.add(towerBase);

  const cableStack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.14), plateCoralMat);
  cableStack.position.set(0, 0.36, 1.08);
  cableStack.castShadow = true;
  cableTower.add(cableStack);

  const cableMat = flatMat('#E4EAF2', 0.35, 0.55);
  const cableStrands: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), cableMat);
    strand.visible = false;
    cableTower.add(strand);
    cableStrands.push(strand);
  }

  const cableHandle = new THREE.Group();
  const chBar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.72, 8), chromeMat);
  chBar.rotation.z = Math.PI / 2;
  cableHandle.add(chBar);
  cableTower.add(cableHandle);
  root.add(cableTower);

  // --- 9. FLOOR MAT ---
  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.022, 1.86), matFloorMat);
  floorMat.position.set(0, 0.011, 0);
  floorMat.receiveShadow = true;
  root.add(floorMat);

  // --- 10. CALF RAISE BLOCK ---
  const calfBlock = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.26), woodMat);
  calfBlock.position.set(0, 0.07, 0.06);
  calfBlock.castShadow = true;
  calfBlock.receiveShadow = true;
  root.add(calfBlock);

  // --- 11. LEG PRESS MACHINE ---
  const legPress = new THREE.Group();
  const lpBase = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 1.65), steelMat);
  lpBase.position.set(0, 0.035, 0.12);
  legPress.add(lpBase);
  const lpBackPad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.78), padMat);
  lpBackPad.position.set(0, 0.42, -0.36);
  lpBackPad.rotation.x = 0.72;
  lpBackPad.castShadow = true;
  legPress.add(lpBackPad);
  const lpSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.32), padMat);
  lpSeat.position.set(0, 0.2, 0.04);
  legPress.add(lpSeat);
  // Angled rails
  for (const sx of [-0.3, 0.3]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 6), chromeMat);
    rail.position.set(sx, 0.72, 0.56);
    rail.rotation.x = -0.78;
    legPress.add(rail);
  }
  const legPressSled = new THREE.Group();
  const lpFootplate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.06), plateDarkMat);
  lpFootplate.rotation.x = 0.78;
  lpFootplate.castShadow = true;
  legPressSled.add(lpFootplate);
  for (const sx of [-0.36, 0.36]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), plateCoralMat);
    p.rotation.z = Math.PI / 2;
    p.position.set(sx, 0.06, 0.08);
    legPressSled.add(p);
  }
  legPress.add(legPressSled);
  root.add(legPress);

  // --- 12. TREADMILL ---
  const treadmill = new THREE.Group();
  const tmDeck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 1.62), plateDarkMat);
  tmDeck.position.set(0, 0.055, 0.02);
  tmDeck.receiveShadow = true;
  treadmill.add(tmDeck);
  const treadmillStripes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.01, 0.045), plateCoralMat);
    s.position.set(0, 0.112, -0.55 + i * 0.38);
    treadmill.add(s);
    treadmillStripes.push(s);
  }
  for (const sx of [-0.35, 0.35]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.92, 0.065), steelMat);
    upright.position.set(sx, 0.5, 0.68);
    upright.rotation.x = -0.14;
    treadmill.add(upright);
  }
  const tmConsole = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.22), steelMat);
  tmConsole.position.set(0, 0.96, 0.62);
  tmConsole.rotation.x = 0.35;
  treadmill.add(tmConsole);
  root.add(treadmill);

  // --- 13. STATIONARY BIKE ---
  const bike = new THREE.Group();
  const bkBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 1.24), steelMat);
  bkBase.position.set(0, 0.028, 0.04);
  bike.add(bkBase);
  const bikeWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), plateCoralMat);
  bikeWheel.rotation.z = Math.PI / 2;
  bikeWheel.position.set(0, 0.34, 0.44);
  bikeWheel.castShadow = true;
  bike.add(bikeWheel);
  const bkSeatPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), steelMat);
  bkSeatPost.position.set(0, 0.38, -0.26);
  bkSeatPost.rotation.x = 0.12;
  bike.add(bkSeatPost);
  const bkSeat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.26), padMat);
  bkSeat.position.set(0, 0.76, -0.28);
  bike.add(bkSeat);
  const bkStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), steelMat);
  bkStem.position.set(0, 0.62, 0.44);
  bkStem.rotation.x = -0.18;
  bike.add(bkStem);
  const bkBars = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8), chromeMat);
  bkBars.rotation.z = Math.PI / 2;
  bkBars.position.set(0, 1.0, 0.36);
  bike.add(bkBars);
  root.add(bike);

  // --- 14. ROWING ERGOMETER ---
  const rower = new THREE.Group();
  const rwRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.66), chromeMat);
  rwRail.position.set(0, 0.28, -0.04);
  rower.add(rwRail);
  const rwFlywheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10),
    plateCoralMat,
  );
  rwFlywheel.rotation.z = Math.PI / 2;
  rwFlywheel.position.set(0, 0.44, 0.84);
  rwFlywheel.castShadow = true;
  rower.add(rwFlywheel);
  const rwLegBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.07), steelMat);
  rwLegBack.position.set(0, 0.13, -0.78);
  rower.add(rwLegBack);
  const rwLegFront = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.08), steelMat);
  rwLegFront.position.set(0, 0.18, 0.72);
  rower.add(rwLegFront);
  const rowerSeat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.24), padMat);
  rowerSeat.position.set(0, 0.35, -0.2);
  rowerSeat.castShadow = true;
  rower.add(rowerSeat);
  const rwChainGeo = new THREE.BufferGeometry();
  updateLinePoints({ geometry: rwChainGeo } as THREE.Line, [
    new THREE.Vector3(0, 0.56, 0.72),
    new THREE.Vector3(0, 0.65, 0.2),
  ]);
  const rowerChain = new THREE.Line(
    rwChainGeo,
    new THREE.LineBasicMaterial({ color: isDarkTheme ? '#E8E1D3' : '#2C3349' }),
  );
  rower.add(rowerChain);
  root.add(rower);

  // --- 15. JUMP ROPE ---
  const ropeGeo = new THREE.BufferGeometry();
  updateLinePoints({ geometry: ropeGeo } as THREE.Line, [
    new THREE.Vector3(-0.3, 0.9, 0.1),
    new THREE.Vector3(0, 0.02, 0.4),
    new THREE.Vector3(0.3, 0.9, 0.1),
  ]);
  const jumpRopeLine = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: '#DF563B' }));
  root.add(jumpRopeLine);

  const hideAll = () => {
    flatBench.visible = false;
    flatBench.position.set(0, 0, 0);
    flatBench.rotation.set(0, 0, 0);
    inclineBench.visible = false;
    barbell.visible = false;
    dumbbellL.visible = false;
    dumbbellR.visible = false;
    kettlebell.visible = false;
    pullupRig.visible = false;
    dipBars.visible = false;
    cableTower.visible = false;
    cableHandle.scale.set(1, 1, 1);
    floorMat.visible = false;
    calfBlock.visible = false;
    legPress.visible = false;
    treadmill.visible = false;
    bike.visible = false;
    rower.visible = false;
    jumpRopeLine.visible = false;
  };
  hideAll();

  return {
    root,
    hideAll,
    flatBench,
    inclineBench,
    barbell,
    dumbbellL,
    dumbbellR,
    kettlebell,
    pullupRig,
    dipBars,
    cableTower,
    cableStack,
    cableStrands,
    cableHandle,
    floorMat,
    calfBlock,
    legPress,
    legPressSled,
    treadmill,
    treadmillStripes,
    bike,
    bikeWheel,
    rower,
    rowerSeat,
    rowerChain,
    jumpRopeLine,
  };
}

/**
 * Helper to create a clean standing default pose (facing +Z, figure's right = -X, left = +X).
 */
function makeStandingBase(pelvisY = 0.88, torsoLeanRad = 0, stanceHalf = 0.16): RigPose {
  const pelvis = new THREE.Vector3(0, pelvisY, 0);
  const sinL = Math.sin(torsoLeanRad);
  const cosL = Math.cos(torsoLeanRad);
  const ribcage = new THREE.Vector3(0, pelvisY + 0.44 * cosL, 0.44 * sinL);
  const head = new THREE.Vector3(0, pelvisY + 0.64 * cosL, 0.64 * sinL);
  const torsoForward = new THREE.Vector3(0, -sinL, cosL).normalize();
  const torsoRight = new THREE.Vector3(-1, 0, 0);

  return {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    handL: new THREE.Vector3(0.28, pelvisY - 0.04, 0.05),
    handR: new THREE.Vector3(-0.28, pelvisY - 0.04, 0.05),
    footL: new THREE.Vector3(stanceHalf, 0, 0.02),
    footR: new THREE.Vector3(-stanceHalf, 0, 0.02),
    elbowPoleL: new THREE.Vector3(0.25, -0.1, -1).normalize(),
    elbowPoleR: new THREE.Vector3(-0.25, -0.1, -1).normalize(),
    kneePoleL: new THREE.Vector3(0.15, 0.1, 1).normalize(),
    kneePoleR: new THREE.Vector3(-0.15, 0.1, 1).normalize(),
  };
}

/**
 * Evaluates the exact 3D biomechanical RigPose + updates equipment props for any exercise.
 */
export function evaluateExerciseAnimation(
  animId: MovementAnimId,
  elapsedSec: number,
  eq: EquipmentSet,
): AnimationFrameOutput {
  eq.hideAll();

  // Base cycle speed (seconds per full rep)
  const repDuration =
    animId === 'burpee'
      ? 3.8
      : animId === 'worlds_greatest_stretch'
        ? 4.6
        : animId === 'cardio_run' || animId === 'mountain_climber'
          ? 1.05
          : animId === 'jump_rope'
            ? 0.72
            : animId === 'cardio_bike'
              ? 1.15
              : animId === 'kettlebell_swing' || animId === 'cardio_row'
                ? 2.1
                : animId === 'plank' || animId === 'side_plank' || animId === 'hollow_body'
                  ? 4.0
                  : 3.1;

  const cycle01 = (elapsedSec / repDuration) % 1;
  const { depth, phaseIndex } = athleticRepCurve(cycle01);
  const sine = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);

  // =========================================================================
  // 1. FLAT BARBELL BENCH PRESS (and Dumbbell Bench / Chest Fly)
  // =========================================================================
  if (
    animId === 'flat_barbell_bench' ||
    animId === 'flat_dumbbell_bench' ||
    animId === 'dumbbell_chest_fly'
  ) {
    eq.flatBench.visible = true;
    // Supine along Z: head at -Z (-0.52), shoulders at -0.32, pelvis at +0.12, feet planted at +0.62
    const benchTop = 0.48;
    const pelvis = new THREE.Vector3(0, benchTop + 0.05, 0.14);
    const ribcage = new THREE.Vector3(0, benchTop + 0.08, -0.28);
    const head = new THREE.Vector3(0, benchTop + 0.07, -0.51);
    const torsoForward = new THREE.Vector3(0, 1, 0); // chest faces UP (+Y)
    // Facing UP with head toward -Z -> spine points (0, 0, -1), forward (0, 1, 0) -> Right = cross(spine, forward) = (+1, 0, 0)?
    // Wait: lying on back with head at -Z and feet at +Z, looking UP (+Y):
    // Right arm is on the -X side if looking from feet? Check:
    // Stand facing +Z (+Y up): right is -X. Now pitch backward 90° around X:
    // head moves to -Z, chest faces +Y, right arm is STILL at -X!
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const footL = new THREE.Vector3(0.24, 0, 0.62);
    const footR = new THREE.Vector3(-0.24, 0, 0.62);
    const kneePoleL = new THREE.Vector3(0.2, 0.7, 0.7).normalize();
    const kneePoleR = new THREE.Vector3(-0.2, 0.7, 0.7).normalize();

    let handL: THREE.Vector3;
    let handR: THREE.Vector3;
    let elbowPoleL: THREE.Vector3;
    let elbowPoleR: THREE.Vector3;

    if (animId === 'flat_barbell_bench') {
      eq.barbell.visible = true;
      // Slight natural J-curve: lockout at z=-0.26, y=1.10; chest touch at z=-0.18, y=0.69
      const barY = 1.09 - depth * 0.4;
      const barZ = -0.26 + depth * 0.08;
      handL = new THREE.Vector3(0.34, barY, barZ);
      handR = new THREE.Vector3(-0.34, barY, barZ);
      // 45° elbow tuck (down & slightly toward feet +Z, outward ±X)
      elbowPoleL = new THREE.Vector3(0.65, -0.58, 0.48).normalize();
      elbowPoleR = new THREE.Vector3(-0.65, -0.58, 0.48).normalize();
      positionBarBetween(eq.barbell, handR, handL);
    } else if (animId === 'flat_dumbbell_bench') {
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      const bellY = 1.08 - depth * 0.41;
      const bellX = 0.16 + depth * 0.21; // slight inward arc at top
      const bellZ = -0.24 + depth * 0.05;
      handL = new THREE.Vector3(bellX, bellY, bellZ);
      handR = new THREE.Vector3(-bellX, bellY, bellZ);
      elbowPoleL = new THREE.Vector3(0.7, -0.55, 0.45).normalize();
      elbowPoleR = new THREE.Vector3(-0.7, -0.55, 0.45).normalize();
      eq.dumbbellL.position.copy(handL);
      eq.dumbbellL.rotation.set(0, -0.25, 0);
      eq.dumbbellR.position.copy(handR);
      eq.dumbbellR.rotation.set(0, 0.25, 0);
    } else {
      // Dumbbell Chest Fly: wide open arc
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      const angle = 0.18 + depth * 1.18; // radians from vertical
      const armReach = 0.5;
      const bellX = 0.18 + Math.sin(angle) * armReach;
      const bellY = 0.58 + Math.cos(angle) * armReach;
      handL = new THREE.Vector3(bellX, bellY, -0.24);
      handR = new THREE.Vector3(-bellX, bellY, -0.24);
      elbowPoleL = new THREE.Vector3(0.4, -0.9, 0.2).normalize();
      elbowPoleR = new THREE.Vector3(-0.4, -0.9, 0.2).normalize();
      eq.dumbbellL.position.copy(handL);
      eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
      eq.dumbbellR.position.copy(handR);
      eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL,
        elbowPoleR,
        kneePoleL,
        kneePoleR,
        footForwardL: new THREE.Vector3(0.1, 0, 1),
        footForwardR: new THREE.Vector3(-0.1, 0, 1),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  }

  // =========================================================================
  // 2. INCLINE DUMBBELL / BARBELL PRESS
  // =========================================================================
  if (animId === 'incline_dumbbell_press' || animId === 'incline_barbell_press') {
    eq.inclineBench.visible = true;
    const pelvis = new THREE.Vector3(0, 0.5, 0.2);
    const ribcage = new THREE.Vector3(0, 0.8, -0.14);
    const head = new THREE.Vector3(0, 0.96, -0.3);
    const torsoForward = new THREE.Vector3(0, 0.72, 0.69).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const footL = new THREE.Vector3(0.24, 0, 0.66);
    const footR = new THREE.Vector3(-0.24, 0, 0.66);
    const kneePoleL = new THREE.Vector3(0.15, 0.5, 0.85).normalize();
    const kneePoleR = new THREE.Vector3(-0.15, 0.5, 0.85).normalize();

    const pressY = 1.38 - depth * 0.42;
    const pressZ = -0.06 + depth * 0.04;
    const spreadX = animId === 'incline_barbell_press' ? 0.34 : 0.17 + depth * 0.18;

    const handL = new THREE.Vector3(spreadX, pressY, pressZ);
    const handR = new THREE.Vector3(-spreadX, pressY, pressZ);

    if (animId === 'incline_barbell_press') {
      eq.barbell.visible = true;
      positionBarBetween(eq.barbell, handR, handL);
    } else {
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      eq.dumbbellL.position.copy(handL);
      eq.dumbbellL.rotation.set(0, -0.2, 0);
      eq.dumbbellR.position.copy(handR);
      eq.dumbbellR.rotation.set(0, 0.2, 0);
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.6, -0.7, 0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.7, 0.25).normalize(),
        kneePoleL,
        kneePoleR,
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  }

  // =========================================================================
  // 3. PUSH-UP & INCLINE PUSH-UP
  // =========================================================================
  if (animId === 'push_up' || animId === 'incline_push_up') {
    const isIncline = animId === 'incline_push_up';
    if (isIncline) {
      eq.flatBench.visible = true;
      // Place bench crosswise in front so hands grip the edge cleanly and body extends behind over floor
      eq.flatBench.rotation.y = Math.PI / 2;
      eq.flatBench.position.set(0, 0, 0.58);
    } else {
      eq.floorMat.visible = true;
    }
    const baseAngle = isIncline ? 0.52 : 0.31;
    const lowAngle = isIncline ? 0.32 : 0.08;
    const ang = baseAngle - depth * (baseAngle - lowAngle);
    const pivotZ = isIncline ? -0.82 : -0.78;
    const footY = 0.03;

    const pelvis = new THREE.Vector3(
      0,
      footY + Math.sin(ang) * 0.82,
      pivotZ + Math.cos(ang) * 0.82,
    );
    const ribcage = new THREE.Vector3(
      0,
      footY + Math.sin(ang) * 1.26,
      pivotZ + Math.cos(ang) * 1.26,
    );
    const head = new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48);
    // Prone facing DOWN (-Y)
    const torsoForward = new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize();
    // Standing facing +Z, pitching forward 90° -> right is STILL -X!
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const handY = isIncline ? 0.45 : 0.03;
    const handZ = isIncline ? 0.46 : 0.46;
    const handL = new THREE.Vector3(0.28, handY, handZ);
    const handR = new THREE.Vector3(-0.28, handY, handZ);
    const footL = new THREE.Vector3(0.11, 0.02, pivotZ);
    const footR = new THREE.Vector3(-0.11, 0.02, pivotZ);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        // 45° elbow tuck back & outward
        elbowPoleL: new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -1, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -1, 0.2).normalize(),
        footForwardL: new THREE.Vector3(0, -0.7, 0.7),
        footForwardR: new THREE.Vector3(0, -0.7, 0.7),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  }

  // =========================================================================
  // 4. BARBELL ROW
  // =========================================================================
  if (animId === 'barbell_row') {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.84, 0.88, 0.17);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.1, 0.2);
    pose.head.set(0, 1.24, 0.36);
    pose.torsoForward.set(0, -0.68, 0.73).normalize();

    // depth=0 -> arms hanging low, depth=1 -> bar pulled up to lower ribs!
    const pull = 1 - depth;
    const barY = 0.56 + pull * 0.34;
    const barZ = 0.24 - pull * 0.09;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.elbowPoleL.set(0.32, 0.65, -0.7).normalize();
    pose.elbowPoleR.set(-0.32, 0.65, -0.7).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);

    return { pose, phaseIndex, contraction01: pull, cycle01 };
  }

  // =========================================================================
  // 5. SINGLE-ARM DUMBBELL ROW (Bench Supported)
  // =========================================================================
  if (animId === 'single_arm_db_row') {
    eq.flatBench.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0.02, 0.78, -0.2);
    const ribcage = new THREE.Vector3(0.02, 0.88, 0.24);
    const head = new THREE.Vector3(0.02, 0.94, 0.44);
    const torsoForward = new THREE.Vector3(0, -0.96, 0.28).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    // Left hand & knee braced cleanly ON bench pad, left shin trailing along bench, right foot planted wide on floor
    const handL = new THREE.Vector3(0.07, 0.45, 0.36);
    const handR = new THREE.Vector3(-0.26, 0.34 + pull * 0.42, 0.2 - pull * 0.16);
    const footL = new THREE.Vector3(0.06, 0.46, -0.58);
    const footR = new THREE.Vector3(-0.34, 0, -0.24);

    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.75, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.2, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  }

  // =========================================================================
  // 6. LAT PULLDOWN
  // =========================================================================
  if (animId === 'lat_pulldown') {
    eq.cableTower.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const lean = -0.14 - pull * 0.08;
    const ribcage = new THREE.Vector3(0, 0.94, 0.08 + Math.sin(lean) * 0.44);
    const head = new THREE.Vector3(0, 1.14, 0.08 + Math.sin(lean) * 0.64);
    const torsoForward = new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const barY = 1.56 - pull * 0.52;
    const barZ = 0.24 - pull * 0.08;
    const handL = new THREE.Vector3(0.36, barY, barZ);
    const handR = new THREE.Vector3(-0.36, barY, barZ);
    const footL = new THREE.Vector3(0.18, 0, 0.48);
    const footR = new THREE.Vector3(-0.18, 0, 0.48);

    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.32 + pull * 0.52;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.12, 1.04),
      new THREE.Vector3(0, 2.12, barZ),
      new THREE.Vector3(0, barY, barZ),
    ]);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.75, -0.5, -0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, -0.5, -0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  }

  // =========================================================================
  // 7. SEATED CABLE ROW
  // =========================================================================
  if (animId === 'cable_row') {
    eq.cableTower.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const lean = 0.16 - pull * 0.24;
    const pelvis = new THREE.Vector3(0, 0.49, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      0.49 + 0.44 * Math.cos(lean),
      -0.16 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.49 + 0.64 * Math.cos(lean), -0.16 + 0.64 * Math.sin(lean));
    const torsoForward = new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const handleZ = 0.44 - pull * 0.46;
    const handleY = 0.72 - pull * 0.04;
    const handL = new THREE.Vector3(0.1, handleY, handleZ);
    const handR = new THREE.Vector3(-0.1, handleY, handleZ);
    const footL = new THREE.Vector3(0.15, 0.2, 0.54);
    const footR = new THREE.Vector3(-0.15, 0.2, 0.54);

    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableHandle.scale.set(0.38, 1, 1);
    eq.cableStack.position.y = 0.32 + pull * 0.46;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.72, 1.04),
      new THREE.Vector3(0, handleY, handleZ),
    ]);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.35, -0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.8, 0.6).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  }

  // =========================================================================
  // 8. PULL-UP / CHIN-UP
  // =========================================================================
  if (animId === 'pull_up') {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.48;
    const pelvis = new THREE.Vector3(0, 1.15 + rise, -0.02);
    const ribcage = new THREE.Vector3(0, 1.59 + rise, -0.02);
    const head = new THREE.Vector3(0, 1.79 + rise, -0.02);
    const handL = new THREE.Vector3(0.34, 2.22, 0);
    const handR = new THREE.Vector3(-0.34, 2.22, 0);
    // Slight athletic knee tuck behind
    const footL = new THREE.Vector3(0.11, 0.42 + rise, -0.18);
    const footR = new THREE.Vector3(-0.11, 0.42 + rise, -0.18);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.65, -0.65, 0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.65, 0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  }

  // =========================================================================
  // 9. OVERHEAD BARBELL / DUMBBELL SHOULDER PRESS
  // =========================================================================
  if (animId === 'overhead_barbell_press' || animId === 'dumbbell_shoulder_press') {
    const pose = makeStandingBase(0.88, 0, 0.17);
    const press = 1 - depth;
    const handY = 1.38 + press * 0.46;
    const handZ = 0.14 - press * 0.1;
    const handX = animId === 'overhead_barbell_press' ? 0.3 : 0.28 - press * 0.08;
    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.elbowPoleL.set(0.42, -0.72, 0.55).normalize();
    pose.elbowPoleR.set(-0.42, -0.72, 0.55).normalize();

    if (animId === 'overhead_barbell_press') {
      eq.barbell.visible = true;
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
    } else {
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      eq.dumbbellL.position.copy(pose.handL);
      eq.dumbbellL.rotation.set(0, -0.25, 0);
      eq.dumbbellR.position.copy(pose.handR);
      eq.dumbbellR.rotation.set(0, 0.25, 0);
    }
    return { pose, phaseIndex, contraction01: press, cycle01 };
  }

  // =========================================================================
  // 10. LATERAL RAISE
  // =========================================================================
  if (animId === 'lateral_raise') {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0.04, 0.16);
    const lift = 1 - depth;
    const ang = 0.12 + lift * 1.38;
    const reach = 0.52;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08 + lift * 0.08);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08 + lift * 0.08);
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();

    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  }

  // =========================================================================
  // 11. FACE PULL
  // =========================================================================
  if (animId === 'face_pull') {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, -0.06, 0.18);
    pose.footR.z = -0.16;
    const pull = 1 - depth;
    const hz = 0.54 - pull * 0.38;
    const hx = 0.12 + pull * 0.22;
    const hy = 1.38 + pull * 0.08;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.85, 0.1, -0.5).normalize();
    pose.elbowPoleR.set(-0.85, 0.1, -0.5).normalize();

    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.32 + pull * 0.38;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 1.46, 1.04),
      new THREE.Vector3(0, hy, hz),
    ]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  }

  // =========================================================================
  // 12. BARBELL & DUMBBELL CURL
  // =========================================================================
  if (animId === 'barbell_curl' || animId === 'dumbbell_curl') {
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.35; // -1.35 down -> +1.00 curled up
    const shoulderY = 1.32;
    const elbowY = 1.04;
    const forearmLen = 0.27;
    const handY = elbowY + Math.sin(ang) * forearmLen;
    const handZ = 0.05 + Math.cos(ang) * forearmLen;
    const hx = animId === 'barbell_curl' ? 0.24 : 0.26;
    pose.handL.set(hx, handY, handZ);
    pose.handR.set(-hx, handY, handZ);
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();

    if (animId === 'barbell_curl') {
      eq.barbell.visible = true;
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
    } else {
      eq.dumbbellL.visible = true;
      eq.dumbbellR.visible = true;
      eq.dumbbellL.position.copy(pose.handL);
      eq.dumbbellL.rotation.set(0, 0, 0);
      eq.dumbbellR.position.copy(pose.handR);
      eq.dumbbellR.rotation.set(0, 0, 0);
    }
    void shoulderY;
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  }

  // =========================================================================
  // 13. TRICEPS PUSHDOWN
  // =========================================================================
  if (animId === 'triceps_pushdown') {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, 0.12, 0.16);
    const ext = 1 - depth; // 0 = bent 90°, 1 = pushed straight down
    const ang = 0.2 - ext * 1.45;
    const handY = 1.04 + Math.sin(ang) * 0.28;
    const handZ = 0.14 + Math.cos(ang) * 0.28;
    pose.handL.set(0.14, handY, handZ);
    pose.handR.set(-0.14, handY, handZ);
    pose.elbowPoleL.set(0.15, -0.2, -0.95).normalize();
    pose.elbowPoleR.set(-0.15, -0.2, -0.95).normalize();

    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableHandle.scale.set(0.45, 1, 1);
    eq.cableStack.position.y = 0.32 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.08, 1.04),
      new THREE.Vector3(0, 2.08, handZ + 0.12),
      new THREE.Vector3(0, handY, handZ),
    ]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  }

  // =========================================================================
  // 14. OVERHEAD TRICEPS EXTENSION
  // =========================================================================
  if (animId === 'overhead_triceps_ext') {
    eq.dumbbellL.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const ext = 1 - depth;
    const handY = 1.44 + ext * 0.42;
    const handZ = -0.14 + ext * 0.14;
    pose.handL.set(0.06, handY, handZ);
    pose.handR.set(-0.06, handY, handZ);
    pose.elbowPoleL.set(0.28, 0.55, 0.78).normalize();
    pose.elbowPoleR.set(-0.28, 0.55, 0.78).normalize();
    eq.dumbbellL.position.set(0, handY, handZ);
    eq.dumbbellL.rotation.set(0, 0, Math.PI / 2);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  }

  // =========================================================================
  // 15. PARALLEL BAR DIPS
  // =========================================================================
  if (animId === 'dips') {
    eq.dipBars.visible = true;
    const drop = depth * 0.34;
    const lean = 0.18 + depth * 0.14;
    const pelvis = new THREE.Vector3(0, 1.08 - drop, -0.06);
    const ribcage = new THREE.Vector3(
      0,
      1.08 - drop + 0.44 * Math.cos(lean),
      -0.06 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      1.08 - drop + 0.64 * Math.cos(lean),
      -0.06 + 0.64 * Math.sin(lean),
    );
    const torsoForward = new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.3, 1.15, 0.04),
        handR: new THREE.Vector3(-0.3, 1.15, 0.04),
        footL: new THREE.Vector3(0.11, 0.42 - drop * 0.75, -0.26),
        footR: new THREE.Vector3(-0.11, 0.42 - drop * 0.75, -0.26),
        elbowPoleL: new THREE.Vector3(0.32, 0.25, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.25, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  }

  // =========================================================================
  // 16. SQUATS (Back Squat, Front Squat, Goblet Squat)
  // =========================================================================
  if (animId === 'back_squat' || animId === 'front_squat' || animId === 'goblet_squat') {
    const isBack = animId === 'back_squat';
    const isFront = animId === 'front_squat';
    const pelvisY = 0.87 - depth * 0.42;
    const pelvisZ = -depth * 0.22;
    const lean = isBack ? 0.06 + depth * 0.42 : 0.04 + depth * 0.22;
    const pose = makeStandingBase(pelvisY, lean, 0.21);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.22, 0, 0.04);
    pose.footR.set(-0.22, 0, 0.04);
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();

    if (isBack) {
      eq.barbell.visible = true;
      const barY = pose.ribcage.y + 0.1;
      const barZ = pose.ribcage.z - 0.1;
      pose.handL.set(0.36, barY, barZ);
      pose.handR.set(-0.36, barY, barZ);
      pose.elbowPoleL.set(0.35, -0.78, -0.52).normalize();
      pose.elbowPoleR.set(-0.35, -0.78, -0.52).normalize();
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
    } else if (isFront) {
      eq.barbell.visible = true;
      const barY = pose.ribcage.y + 0.08;
      const barZ = pose.ribcage.z + 0.12;
      pose.handL.set(0.24, barY, barZ);
      pose.handR.set(-0.24, barY, barZ);
      pose.elbowPoleL.set(0.18, 0.05, 0.98).normalize();
      pose.elbowPoleR.set(-0.18, 0.05, 0.98).normalize();
      positionBarBetween(eq.barbell, pose.handR, pose.handL);
    } else {
      eq.kettlebell.visible = true;
      const kbY = pose.ribcage.y - 0.02;
      const kbZ = pose.ribcage.z + 0.24;
      pose.handL.set(0.11, kbY, kbZ);
      pose.handR.set(-0.11, kbY, kbZ);
      pose.elbowPoleL.set(0.25, -0.85, 0.45).normalize();
      pose.elbowPoleR.set(-0.25, -0.85, 0.45).normalize();
      eq.kettlebell.position.set(0, kbY + 0.03, kbZ);
      eq.kettlebell.rotation.set(0, 0, 0);
    }

    return { pose, phaseIndex, contraction01: depth, cycle01 };
  }

  // =========================================================================
  // 17. ROMANIAN DEADLIFT & CONVENTIONAL DEADLIFT
  // =========================================================================
  if (animId === 'romanian_deadlift' || animId === 'conventional_deadlift') {
    eq.barbell.visible = true;
    const isConv = animId === 'conventional_deadlift';
    const pelvisY = isConv ? 0.87 - depth * 0.3 : 0.87 - depth * 0.09;
    const pelvisZ = -depth * (isConv ? 0.28 : 0.24);
    const lean = 0.04 + depth * (isConv ? 1.02 : 1.14);
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();

    const barY = isConv ? 0.74 - depth * 0.5 : 0.74 - depth * 0.38;
    const barZ = 0.14 + depth * 0.04;
    pose.handL.set(0.26, barY, barZ);
    pose.handR.set(-0.26, barY, barZ);
    pose.elbowPoleL.set(0.2, 0.1, -0.95).normalize();
    pose.elbowPoleR.set(-0.2, 0.1, -0.95).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);

    return { pose, phaseIndex, contraction01: depth, cycle01 };
  }

  // =========================================================================
  // 18. WALKING LUNGE & BULGARIAN SPLIT SQUAT
  // =========================================================================
  if (animId === 'lunge' || animId === 'bulgarian_split_squat') {
    const isBulg = animId === 'bulgarian_split_squat';
    if (isBulg) {
      eq.flatBench.visible = true;
      eq.flatBench.position.set(0, 0, -0.68);
    }
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.36;
    const pose = makeStandingBase(0.84 - drop, 0.08 + depth * 0.1, 0.16);
    pose.footL.set(0.15, 0, 0.42);
    pose.footR.set(-0.15, isBulg ? 0.44 : 0.02, -0.44);
    pose.handL.set(0.26, pose.ribcage.y - 0.5, 0.04);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, 0.04);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  }

  // =========================================================================
  // 19. HIP THRUST & GLUTE BRIDGE
  // =========================================================================
  if (animId === 'hip_thrust' || animId === 'glute_bridge') {
    const isThrust = animId === 'hip_thrust';
    if (isThrust) {
      eq.flatBench.visible = true;
      eq.flatBench.position.set(0, 0, -0.58);
      eq.barbell.visible = true;
    } else {
      eq.floorMat.visible = true;
    }
    const lift = 1 - depth; // 0 = hips low, 1 = tabletop lockout
    const shoulderY = isThrust ? 0.48 : 0.12;
    const shoulderZ = isThrust ? -0.14 : -0.34;
    const pelvisY = isThrust ? 0.22 + lift * 0.34 : 0.12 + lift * 0.26;
    const pelvisZ = isThrust ? 0.24 + lift * 0.04 : 0.08 + lift * 0.04;

    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, shoulderY, shoulderZ);
    const head = new THREE.Vector3(0, shoulderY + (isThrust ? 0.14 : 0.04), shoulderZ - 0.2);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(torsoRight, spine).normalize();

    const footL = new THREE.Vector3(0.2, 0, pelvisZ + 0.42);
    const footR = new THREE.Vector3(-0.2, 0, pelvisZ + 0.42);
    const handL = isThrust
      ? new THREE.Vector3(0.28, pelvisY + 0.09, pelvisZ + 0.02)
      : new THREE.Vector3(0.26, 0.06, 0.02);
    const handR = isThrust
      ? new THREE.Vector3(-0.28, pelvisY + 0.09, pelvisZ + 0.02)
      : new THREE.Vector3(-0.26, 0.06, 0.02);

    if (isThrust) {
      positionBarBetween(eq.barbell, handR, handL);
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.6, -0.5, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.5, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  }

  // =========================================================================
  // 20. LEG PRESS
  // =========================================================================
  if (animId === 'leg_press') {
    eq.legPress.visible = true;
    const ext = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.3, 0.04);
    const ribcage = new THREE.Vector3(0, 0.62, -0.26);
    const head = new THREE.Vector3(0, 0.78, -0.4);
    const torsoForward = new THREE.Vector3(0, 0.72, 0.69).normalize();

    const sledDist = 0.54 + ext * 0.34;
    const footY = 0.34 + sledDist * 0.7;
    const footZ = 0.04 + sledDist * 0.72;
    eq.legPressSled.position.set(0, footY + 0.04, footZ + 0.06);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.36, 0.06),
        handR: new THREE.Vector3(-0.28, 0.36, 0.06),
        footL: new THREE.Vector3(0.18, footY, footZ),
        footR: new THREE.Vector3(-0.18, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.6, -0.5, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.5, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.9, 0.25).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.9, 0.25).normalize(),
        footForwardL: new THREE.Vector3(0, 1, -0.4),
        footForwardR: new THREE.Vector3(0, 1, -0.4),
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  }

  // =========================================================================
  // 21. LYING LEG CURL
  // =========================================================================
  if (animId === 'lying_leg_curl') {
    eq.flatBench.visible = true;
    const curl = 1 - depth;
    const by = 0.52;
    const pelvis = new THREE.Vector3(0, by, -0.06);
    const ribcage = new THREE.Vector3(0, by + 0.04, 0.36);
    const head = new THREE.Vector3(0, by + 0.08, 0.58);
    // Prone facing down
    const torsoForward = new THREE.Vector3(0, -1, 0);
    const torsoRight = new THREE.Vector3(-1, 0, 0);

    const kneeZ = -0.46;
    const shinAng = curl * 1.95; // 0 = straight back (-Z), 1.95 rad = curled up toward glutes
    const footY = by - 0.04 + Math.sin(shinAng) * 0.4;
    const footZ = kneeZ - Math.cos(shinAng) * 0.4;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.22, 0.38, 0.46),
        handR: new THREE.Vector3(-0.22, 0.38, 0.46),
        footL: new THREE.Vector3(0.12, footY, footZ),
        footR: new THREE.Vector3(-0.12, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.8, 0.2, 0.2).normalize(),
        elbowPoleR: new THREE.Vector3(-0.8, 0.2, 0.2).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  }

  // =========================================================================
  // 22. STANDING CALF RAISE
  // =========================================================================
  if (animId === 'calf_raise') {
    eq.calfBlock.visible = true;
    const lift = 1 - depth;
    const riseY = 0.1 + lift * 0.13;
    const pose = makeStandingBase(0.88 + riseY, 0, 0.14);
    pose.footL.set(0.14, 0.12 + lift * 0.08, 0.02);
    pose.footR.set(-0.14, 0.12 + lift * 0.08, 0.02);
    pose.footForwardL = new THREE.Vector3(0, -0.35 + (1 - lift) * 0.55, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.35 + (1 - lift) * 0.55, 1).normalize();
    pose.handL.set(0.24, pose.pelvis.y - 0.02, 0.04);
    pose.handR.set(-0.24, pose.pelvis.y - 0.02, 0.04);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  }

  // =========================================================================
  // 23. FOREARM PLANK & SIDE PLANK
  // =========================================================================
  if (animId === 'plank') {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    const pelvis = new THREE.Vector3(0, 0.34 + breathe, -0.02);
    const ribcage = new THREE.Vector3(0, 0.36 + breathe, 0.42);
    const head = new THREE.Vector3(0, 0.35 + breathe, 0.64);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, 0.04, 0.66),
        handR: new THREE.Vector3(-0.14, 0.04, 0.66),
        footL: new THREE.Vector3(0.11, 0.03, -0.82),
        footR: new THREE.Vector3(-0.11, 0.03, -0.82),
        elbowPoleL: new THREE.Vector3(0.15, -0.85, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.85, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
      },
      phaseIndex,
      contraction01: 0.72 + breathe * 10,
      cycle01,
    };
  }

  if (animId === 'side_plank') {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    // True forearm side plank: bottom elbow stacked directly beneath right shoulder on the mat
    const pelvis = new THREE.Vector3(0, 0.27 + breathe, 0.0);
    const ribcage = new THREE.Vector3(0, 0.36 + breathe, 0.42);
    const head = new THREE.Vector3(0, 0.42 + breathe, 0.62);
    const torsoForward = new THREE.Vector3(1, 0, 0);
    const torsoRight = new THREE.Vector3(0, -1, 0);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0, 0.96 + breathe, 0.42), // top arm stacked skyward
        handR: new THREE.Vector3(0.26, 0.03, 0.42), // bottom forearm resting forward along mat
        footL: new THREE.Vector3(0, 0.13, -0.78),
        footR: new THREE.Vector3(0, 0.03, -0.78),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, -0.98, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
      },
      phaseIndex,
      contraction01: 0.75 + breathe * 8,
      cycle01,
    };
  }

  // =========================================================================
  // 24. DEAD BUG & HOLLOW BODY HOLD
  // =========================================================================
  if (animId === 'dead_bug') {
    eq.floorMat.visible = true;
    const swing = Math.sin(cycle01 * Math.PI * 2); // -1..+1 alternating sides
    const extL = Math.max(0, swing);
    const extR = Math.max(0, -swing);
    const pelvis = new THREE.Vector3(0, 0.12, 0.12);
    const ribcage = new THREE.Vector3(0, 0.13, -0.32);
    const head = new THREE.Vector3(0, 0.16, -0.54);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.2, 0.66 - extL * 0.48, -0.3 - extL * 0.42),
        handR: new THREE.Vector3(-0.2, 0.66 - extR * 0.48, -0.3 - extR * 0.42),
        footL: new THREE.Vector3(0.14, 0.5 - extR * 0.36, 0.44 + extR * 0.46),
        footR: new THREE.Vector3(-0.14, 0.5 - extL * 0.36, 0.44 + extL * 0.46),
        elbowPoleL: new THREE.Vector3(0.2, -0.5, 0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, -0.5, 0.8).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: Math.abs(swing),
      cycle01,
    };
  }

  if (animId === 'hollow_body') {
    eq.floorMat.visible = true;
    const rock = Math.sin(cycle01 * Math.PI * 2) * 0.08;
    const pelvis = new THREE.Vector3(0, 0.12, 0.04);
    const ribcage = new THREE.Vector3(0, 0.22 + rock, -0.38);
    const head = new THREE.Vector3(0, 0.32 + rock * 1.4, -0.58);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.42 + rock * 1.6, -0.84),
        handR: new THREE.Vector3(-0.18, 0.42 + rock * 1.6, -0.84),
        footL: new THREE.Vector3(0.1, 0.3 - rock * 1.6, 0.82),
        footR: new THREE.Vector3(-0.1, 0.3 - rock * 1.6, 0.82),
        elbowPoleL: new THREE.Vector3(0.3, -0.8, 0.3).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.8, 0.3).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: 0.82,
      cycle01,
    };
  }

  // =========================================================================
  // 25. HANGING LEG RAISE
  // =========================================================================
  if (animId === 'hanging_leg_raise') {
    eq.pullupRig.visible = true;
    const raise = 1 - depth;
    const pelvis = new THREE.Vector3(0, 1.18 + raise * 0.06, -0.02);
    const ribcage = new THREE.Vector3(0, 1.62, -0.02);
    const head = new THREE.Vector3(0, 1.82, -0.02);
    const legAng = raise * 1.48; // 0 = hanging down, 1.48 = horizontal/above!
    const footY = pelvis.y - Math.cos(legAng) * 0.78;
    const footZ = Math.sin(legAng) * 0.76;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(0.11, footY, footZ),
        footR: new THREE.Vector3(-0.11, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  }

  // =========================================================================
  // 26. RUSSIAN TWIST
  // =========================================================================
  if (animId === 'russian_twist') {
    eq.floorMat.visible = true;
    const twist = Math.sin(cycle01 * Math.PI * 2); // -1..+1
    const yaw = twist * 0.72;
    const pelvis = new THREE.Vector3(0, 0.14, -0.06);
    const ribcage = new THREE.Vector3(0, 0.48, -0.32);
    const head = new THREE.Vector3(0, 0.64, -0.44);
    const torsoForward = new THREE.Vector3(Math.sin(yaw), 0.55, Math.cos(yaw)).normalize();
    const torsoRight = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();

    const hx = Math.sin(yaw) * 0.4;
    const hz = -0.1 + Math.cos(yaw) * 0.34;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(hx + 0.06, 0.36, hz),
        handR: new THREE.Vector3(hx - 0.06, 0.36, hz),
        footL: new THREE.Vector3(0.13, 0.2, 0.58),
        footR: new THREE.Vector3(-0.13, 0.2, 0.58),
        elbowPoleL: new THREE.Vector3(0.4, -0.6, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.6, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.4).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(twist),
      cycle01,
    };
  }

  // =========================================================================
  // 27. KETTLEBELL SWING
  // =========================================================================
  if (animId === 'kettlebell_swing') {
    eq.kettlebell.visible = true;
    const snap = 1 - depth; // 0 = deep hinge hike back, 1 = standing chest-height float
    const lean = (1 - snap) * 1.05;
    const pelvisY = 0.88 - (1 - snap) * 0.14;
    const pelvisZ = -(1 - snap) * 0.26;
    const pose = makeStandingBase(pelvisY, lean, 0.24);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();

    const kbY = 0.48 + snap * 0.78;
    const kbZ = -0.14 + snap * 0.72;
    pose.handL.set(0.08, kbY, kbZ);
    pose.handR.set(-0.08, kbY, kbZ);
    pose.elbowPoleL.set(0.25, -0.5, -0.8).normalize();
    pose.elbowPoleR.set(-0.25, -0.5, -0.8).normalize();
    eq.kettlebell.position.set(0, kbY, kbZ + 0.04);
    eq.kettlebell.rotation.set(-snap * 1.2 + 0.4, 0, 0);

    return { pose, phaseIndex, contraction01: snap, cycle01 };
  }

  // =========================================================================
  // 28. BURPEE
  // =========================================================================
  if (animId === 'burpee') {
    eq.floorMat.visible = true;
    const t = cycle01;
    if (t < 0.25) {
      // Squat down to plant hands
      const p = easeInOut(t / 0.25);
      const pose = makeStandingBase(0.88 - p * 0.46, p * 0.85, 0.18);
      pose.handL.set(0.24, 0.82 - p * 0.78, 0.1 + p * 0.28);
      pose.handR.set(-0.24, 0.82 - p * 0.78, 0.1 + p * 0.28);
      return { pose, phaseIndex: 0, contraction01: p, cycle01 };
    }
    if (t < 0.52) {
      // Plank kick-back & chest dip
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
        },
        phaseIndex: 1,
        contraction01: dip,
        cycle01,
      };
    }
    if (t < 0.75) {
      // Snap feet forward into rising squat
      const p = easeInOut((t - 0.52) / 0.23);
      const pose = makeStandingBase(0.44 + p * 0.44, (1 - p) * 0.72, 0.18);
      pose.handL.set(0.24, 0.08 + p * 0.95, 0.34 - p * 0.24);
      pose.handR.set(-0.24, 0.08 + p * 0.95, 0.34 - p * 0.24);
      return { pose, phaseIndex: 2, contraction01: p, cycle01 };
    }
    // Vertical jump reach!
    const j = Math.sin(((t - 0.75) / 0.25) * Math.PI);
    const pose = makeStandingBase(0.88 + j * 0.26, 0, 0.16);
    pose.footL.y = j * 0.24;
    pose.footR.y = j * 0.24;
    pose.handL.set(0.24, 1.38 + j * 0.68, 0.04);
    pose.handR.set(-0.24, 1.38 + j * 0.68, 0.04);
    return { pose, phaseIndex: 3, contraction01: j, cycle01 };
  }

  // =========================================================================
  // 29. MOUNTAIN CLIMBER
  // =========================================================================
  if (animId === 'mountain_climber') {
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
      },
      phaseIndex,
      contraction01: Math.abs(drive),
      cycle01,
    };
  }

  // =========================================================================
  // 30. WORLD'S GREATEST STRETCH (Mobility Flow)
  // =========================================================================
  if (animId === 'worlds_greatest_stretch') {
    eq.floorMat.visible = true;
    const open = 1 - depth; // 0 = elbow tucked low to ankle, 1 = thoracic rotation skyward!
    const pelvis = new THREE.Vector3(0, 0.44, -0.08);
    const ribcage = new THREE.Vector3(0.02, 0.54 + open * 0.08, 0.34);
    const head = new THREE.Vector3(0.04, 0.62 + open * 0.1, 0.52);
    const torsoForward = new THREE.Vector3(open * 0.82, -0.58 + open * 0.45, 0.32).normalize();
    const torsoRight = new THREE.Vector3(
      -Math.cos(open * 0.9),
      -Math.sin(open * 0.9),
      0,
    ).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Left arm opens skyward, right hand stays planted on mat!
        handL: new THREE.Vector3(0.12 + open * 0.22, 0.18 + open * 0.96, 0.34 - open * 0.06),
        handR: new THREE.Vector3(-0.18, 0.03, 0.44),
        footL: new THREE.Vector3(0.24, 0.02, 0.44),
        footR: new THREE.Vector3(-0.14, 0.03, -0.74),
        elbowPoleL: new THREE.Vector3(0.5, 0.3, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.2, -0.8).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0),
      },
      phaseIndex,
      contraction01: open,
      cycle01,
    };
  }

  // =========================================================================
  // 31. CARDIO: TREADMILL RUN, STATIONARY BIKE, ROWING MACHINE, JUMP ROPE, FARMER CARRY
  // =========================================================================
  if (animId === 'cardio_run') {
    eq.treadmill.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const bounce = Math.abs(Math.sin(ph)) * 0.07;
    const pose = makeStandingBase(0.98 + bounce, 0.12, 0.13);
    pose.footL.set(0.12, 0.13 + Math.max(0, Math.sin(ph)) * 0.22, Math.cos(ph) * 0.34);
    pose.footR.set(-0.12, 0.13 + Math.max(0, -Math.sin(ph)) * 0.22, -Math.cos(ph) * 0.34);
    pose.handL.set(0.25, 1.16 + Math.sin(ph + Math.PI) * 0.08, 0.18 - Math.cos(ph) * 0.24);
    pose.handR.set(-0.25, 1.16 + Math.sin(ph) * 0.08, 0.18 + Math.cos(ph) * 0.24);
    // Scroll treadmill belt stripes
    eq.treadmillStripes.forEach((s, idx) => {
      const z = ((((-0.6 + idx * 0.38 - cycle01 * 1.52) % 1.52) + 1.52) % 1.52) - 0.72;
      s.position.z = z;
    });
    return { pose, phaseIndex, contraction01: sine, cycle01 };
  }

  if (animId === 'cardio_bike') {
    eq.bike.visible = true;
    const ph = cycle01 * Math.PI * 2;
    eq.bikeWheel.rotation.x = ph * 2;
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
      },
      phaseIndex,
      contraction01: sine,
      cycle01,
    };
  }

  if (animId === 'cardio_row') {
    eq.rower.visible = true;
    const drive = 1 - depth; // 0 = catch forward, 1 = finish pulled back
    const seatZ = 0.16 - drive * 0.56;
    const lean = 0.34 - drive * 0.62;
    const pelvis = new THREE.Vector3(0, 0.44, seatZ);
    const ribcage = new THREE.Vector3(
      0,
      0.44 + 0.44 * Math.cos(lean),
      seatZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.44 + 0.64 * Math.cos(lean), seatZ + 0.64 * Math.sin(lean));
    const handleZ = 0.62 - drive * 0.9;
    const handleY = 0.66 + drive * 0.06;

    eq.rowerSeat.position.z = seatZ;
    updateLinePoints(eq.rowerChain, [
      new THREE.Vector3(0, 0.56, 0.72),
      new THREE.Vector3(0, handleY, handleZ),
    ]);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.16, handleY, handleZ),
        handR: new THREE.Vector3(-0.16, handleY, handleZ),
        footL: new THREE.Vector3(0.14, 0.28, 0.56),
        footR: new THREE.Vector3(-0.14, 0.28, 0.56),
        elbowPoleL: new THREE.Vector3(0.35, -0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: drive,
      cycle01,
    };
  }

  if (animId === 'jump_rope') {
    eq.jumpRopeLine.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const hop = Math.max(0, Math.sin(ph)) * 0.14;
    const pose = makeStandingBase(0.88 + hop, 0, 0.12);
    pose.footL.y = hop;
    pose.footR.y = hop;
    pose.handL.set(0.32, 0.94 + hop * 0.5, 0.16);
    pose.handR.set(-0.32, 0.94 + hop * 0.5, 0.16);

    // Spinning rope parabolic arc
    const ropePts: THREE.Vector3[] = [];
    const ropeAng = ph - Math.PI / 2;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = THREE.MathUtils.lerp(-0.32, 0.32, u);
      const arch = Math.sin(u * Math.PI);
      const y = 0.94 + Math.sin(ropeAng) * arch * 0.92;
      const z = 0.16 + Math.cos(ropeAng) * arch * 0.92;
      ropePts.push(new THREE.Vector3(x, Math.max(0.02, y), z));
    }
    updateLinePoints(eq.jumpRopeLine, ropePts);
    return { pose, phaseIndex, contraction01: hop / 0.14, cycle01 };
  }

  // Default / Farmer Carry
  eq.dumbbellL.visible = true;
  eq.dumbbellR.visible = true;
  const ph = cycle01 * Math.PI * 2;
  const pose = makeStandingBase(0.88 + Math.abs(Math.sin(ph)) * 0.03, 0, 0.16);
  pose.footL.set(0.16, Math.max(0, Math.sin(ph)) * 0.14, Math.cos(ph) * 0.24);
  pose.footR.set(-0.16, Math.max(0, -Math.sin(ph)) * 0.14, -Math.cos(ph) * 0.24);
  pose.handL.set(0.28, 0.8, 0.04);
  pose.handR.set(-0.28, 0.8, 0.04);
  eq.dumbbellL.position.copy(pose.handL);
  eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
  eq.dumbbellR.position.copy(pose.handR);
  eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
  return { pose, phaseIndex, contraction01: 0.7, cycle01 };
}
