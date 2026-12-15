import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addGabledRoof,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addWindow,
  createSkyLanterns,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  toneColor,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * 2. TUESDAY — COASTAL LIGHTHOUSE (Basalt Sea-Stack, Harbor & Silky 360° Beacon)
 */
export function buildLighthouse(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const cream = 0xf7f1e5;
  const crimson = 0xcf4d36;
  const slate = 0x354254;
  const basalt = 0x455063;
  const wood = 0x7d573d;
  const woodDark = 0x5c3e2a;
  const copper = 0x2c8c72;
  const brass = 0xdba848;
  const boatAccent = toneColor(tones, 0, 0x3b63bf);
  const shutterAccent = toneColor(tones, 2, 0x3b63bf);
  const cottageRoofColor = 0xc24f38;

  // Sculpted turquoise-teal faceted ocean basin with beveled rim & animated sea-foam ring
  const seaGeo = loftProfile(
    [
      { y: -0.52, rx: 3.15, rz: 3.15 },
      { y: -0.22, rx: 3.68, rz: 3.68 },
      { y: -0.1, rx: 3.62, rz: 3.62 },
    ],
    12,
    { angleOffset: 0.2 },
  );
  const seaDisc = addShaded(islandGroup, seaGeo, 0x248ea8, {
    roughness: 0.56,
    metalness: 0.12,
    jitter: 0.03,
    aoBottom: 0.16,
    seed: 201,
  });
  // Animated translucent white sea-foam wave ring hugging the basalt sea-stack
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xeaf8fc,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const foamRing = addMesh(
    islandGroup,
    new THREE.RingGeometry(2.38, 2.66, 14),
    foamMat,
    -0.14,
    -0.08,
    -0.14,
    false,
    false,
  );
  foamRing.rotation.x = -Math.PI / 2;

  // Craggy sculpted basalt sea-stack cliff with terraced coastal grass plateau
  const cliffGeo = loftProfile(
    [
      { y: -0.45, rx: 2.68, rz: 2.58 },
      { y: 0.05, rx: 2.52, rz: 2.42 },
      { y: 0.52, rx: 2.18, rz: 2.12 },
      { y: 0.84, rx: 1.98, rz: 1.94 },
    ],
    10,
    { angleOffset: 0.3 },
  );
  displaceWatertight(cliffGeo, {
    radialAmp: 0.26,
    ampY: 0.06,
    seed: 205,
    mask: (_x, y) => (y > 0.78 ? 0.18 : 1),
  });
  addShaded(islandGroup, cliffGeo, basalt, {
    x: -0.15,
    z: -0.15,
    jitter: 0.065,
    aoBottom: 0.22,
    seed: 206,
  });

  // Coastal meadow turf cap on top of sea-stack (top cleanly at y = 0.98)
  const turfGeo = loftProfile(
    [
      { y: 0.8, rx: 2.02, rz: 1.98 },
      { y: 0.92, rx: 2.04, rz: 2.0 },
      { y: 0.98, rx: 1.92, rz: 1.88 },
    ],
    10,
    { angleOffset: 0.3 },
  );
  displaceWatertight(turfGeo, { radialAmp: 0.14, ampY: 0, seed: 208 });
  addShaded(islandGroup, turfGeo, 0x4c8a62, { x: -0.15, z: -0.15, jitter: 0.038, seed: 209 });

  // Secondary offshore basalt rock outcrops
  for (const [rx, rz, sz] of [
    [-2.45, 1.55, 0.42],
    [2.6, -1.65, 0.34],
  ]) {
    const rock = displaceWatertight(new THREE.DodecahedronGeometry(sz, 0), {
      ampX: sz * 0.3,
      ampY: sz * 0.25,
      ampZ: sz * 0.3,
      seed: Math.round(rx * 10 + 220),
    });
    const rm = addShaded(islandGroup, rock, basalt, { x: rx, y: -0.04, z: rz, jitter: 0.06 });
    rm.scale.y = 0.75;
  }

  // Bespoke tapered octagonal lighthouse + cupola + keeper cottage wireframe (0/6 blueprint)
  addBlueprintCylinder(blueprintGroup, 0.62, 1.02, 2.6, 8, -0.22, 2.28, -0.22, 0x2699b5);
  addBlueprintCylinder(blueprintGroup, 0.56, 0.56, 0.68, 8, -0.22, 3.92, -0.22, 0x2699b5);
  addBlueprintCone(blueprintGroup, 0.66, 0.68, 8, -0.22, 4.62, -0.22, 0x2699b5);
  addBlueprintBox(blueprintGroup, 1.18, 0.74, 0.94, 0.88, 1.32, 0.26, 0x2699b5);

  // --- TIER 1: Planked Timber Harbor Pier, Lantern Post, Crates & Sculpted Sailboat ---
  // Pier stringers + individual beveled deck planks
  addBeveledBlock(tierGroups[0], 0.88, 0.07, 1.82, woodDark, 1.72, 0.03, 1.2, { seed: 211 });
  for (let i = 0; i < 9; i++) {
    addBeveledBlock(tierGroups[0], 0.92, 0.045, 0.17, wood, 1.72, 0.085, 0.4 + i * 0.2, {
      bevel: 0.008,
      seed: 215 + i,
    });
  }
  // Pilings with mooring caps & cargo crate + harbor post lantern
  for (const pz of [0.46, 1.18, 1.94]) {
    for (const px of [1.34, 2.1]) {
      addShaded(tierGroups[0], new THREE.CylinderGeometry(0.062, 0.072, 0.62, 6), woodDark, {
        x: px,
        y: -0.08,
        z: pz,
        seed: 225,
      });
    }
  }
  addBeveledBlock(tierGroups[0], 0.26, 0.22, 0.26, 0xb58555, 1.54, 0.21, 1.76, {
    ry: 0.22,
    seed: 228,
  });
  // Coopered harbor barrel & iron mooring bollard with coiled hawser rope on pier
  const pierBarrel = loftProfile(
    [
      { y: 0, rx: 0.1, rz: 0.1 },
      { y: 0.14, rx: 0.125, rz: 0.125 },
      { y: 0.28, rx: 0.1, rz: 0.1 },
    ],
    7,
  );
  addShaded(tierGroups[0], pierBarrel, 0x8a5b3a, { x: 1.46, y: 0.1, z: 1.44, seed: 226 });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(0.055, 0.068, 0.18, 6), slate, {
    x: 2.04,
    y: 0.19,
    z: 0.74,
    seed: 227,
  });
  addMesh(
    tierGroups[0],
    new THREE.TorusGeometry(0.075, 0.018, 4, 8),
    matte(0xc4a474, 0.9, 0.02),
    2.04,
    0.13,
    0.74,
  ).rotation.x = Math.PI / 2;
  // Harbor lantern post on pier corner
  addShaded(tierGroups[0], new THREE.CylinderGeometry(0.025, 0.032, 0.68, 5), slate, {
    x: 2.08,
    y: 0.44,
    z: 1.94,
    seed: 229,
  });
  addMesh(
    tierGroups[0],
    new THREE.OctahedronGeometry(0.075, 0),
    emissiveGlow(0xffd06e, 1.3),
    2.08,
    0.82,
    1.94,
    false,
    false,
  );

  // Sculpted Low-Poly Sailboat (curved lofted hull, cabin, mast, boom & billowing layered sails!)
  const boat = new THREE.Group();
  boat.position.set(2.62, -0.02, 0.48);
  boat.rotation.y = -0.35;
  const hullGeo = loftProfile(
    [
      { y: -0.1, rx: 0.14, rz: 0.34 },
      { y: 0.02, rx: 0.22, rz: 0.48 },
      { y: 0.11, rx: 0.24, rz: 0.56 },
    ],
    6,
  );
  addShaded(boat, hullGeo, boatAccent, { jitter: 0.03, seed: 230 });
  addBeveledBlock(boat, 0.32, 0.04, 0.72, cream, 0, 0.11, 0, { bevel: 0.01, seed: 231 });
  addBeveledBlock(boat, 0.18, 0.11, 0.26, cream, 0, 0.18, -0.06, { bevel: 0.012, seed: 232 });
  // Mast & horizontal boom
  addShaded(boat, new THREE.CylinderGeometry(0.018, 0.024, 1.05, 5), wood, { y: 0.62, seed: 233 });
  addShaded(boat, new THREE.CylinderGeometry(0.014, 0.014, 0.44, 5), wood, {
    y: 0.28,
    z: -0.22,
    rx: Math.PI / 2,
    seed: 234,
  });
  // Billowing main triangular sail + smaller front jib sail
  const mainSailShape = new THREE.Shape();
  mainSailShape.moveTo(0, 0);
  mainSailShape.lineTo(0, 0.84);
  mainSailShape.lineTo(-0.44, 0.04);
  mainSailShape.closePath();
  const mainSailGeo = new THREE.ExtrudeGeometry(mainSailShape, {
    depth: 0.025,
    bevelEnabled: false,
  });
  mainSailGeo.rotateY(Math.PI / 2);
  addShaded(boat, mainSailGeo, cream, { x: -0.01, y: 0.28, z: -0.02, ry: 0.1, seed: 235 });
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(0, 0.64);
  jibShape.lineTo(0.32, 0.02);
  jibShape.closePath();
  const jibGeo = new THREE.ExtrudeGeometry(jibShape, { depth: 0.02, bevelEnabled: false });
  jibGeo.rotateY(Math.PI / 2);
  addShaded(boat, jibGeo, 0xf2e4cc, { x: 0.01, y: 0.26, z: 0.04, ry: -0.1, seed: 236 });
  tierGroups[0].add(boat);

  // --- TIER 2: Battered Octagonal Lighthouse Base, Stone Skirt & Arched Door ---
  const lx = -0.22;
  const lz = -0.22;
  // Stepped masonry foundation collar
  addShaded(tierGroups[1], new THREE.CylinderGeometry(1.02, 1.12, 0.24, 8), slate, {
    x: lx,
    y: 1.06,
    z: lz,
    ry: Math.PI / 8,
    seed: 240,
  });
  addShaded(tierGroups[1], new THREE.CylinderGeometry(0.84, 0.98, 0.72, 8), cream, {
    x: lx,
    y: 1.5,
    z: lz,
    ry: Math.PI / 8,
    seed: 241,
  });
  addShaded(tierGroups[1], new THREE.CylinderGeometry(0.76, 0.84, 0.56, 8), crimson, {
    x: lx,
    y: 2.12,
    z: lz,
    ry: Math.PI / 8,
    seed: 242,
  });
  // Recessed stone doorway porch with triangular pediment, timber door & brass porthole
  addBeveledBlock(tierGroups[1], 0.44, 0.58, 0.22, slate, lx, 1.38, lz + 0.88, {
    bevel: 0.02,
    seed: 243,
  });
  addShaded(tierGroups[1], new THREE.ConeGeometry(0.32, 0.2, 4), slate, {
    x: lx,
    y: 1.76,
    z: lz + 0.9,
    ry: Math.PI / 4,
    seed: 245,
  });
  addBeveledBlock(tierGroups[1], 0.3, 0.48, 0.14, wood, lx, 1.34, lz + 0.94, {
    bevel: 0.012,
    seed: 244,
  });
  // Crisp stone stringcourse molding collar between white & crimson bands
  addShaded(tierGroups[1], new THREE.CylinderGeometry(0.865, 0.875, 0.07, 8), slate, {
    x: lx,
    y: 1.85,
    z: lz,
    ry: Math.PI / 8,
    seed: 246,
  });
  // Curving low dry-stone coastal cliff parapet blocks framing the cliff rim
  for (let i = 0; i < 4; i++) {
    const a = 0.65 + i * 0.44;
    addBeveledBlock(
      tierGroups[1],
      0.42,
      0.22,
      0.14,
      0x6b7485,
      -0.15 + Math.cos(a) * 1.66,
      1.06,
      -0.15 + Math.sin(a) * 1.66,
      { bevel: 0.016, ry: -a + Math.PI / 2, seed: 247 + i },
    );
  }
  addMesh(
    tierGroups[1],
    new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8),
    emissiveGlow(0xffd270, 1.15),
    lx,
    2.12,
    lz + 0.78,
    false,
    false,
  ).rotation.x = Math.PI / 2;

  // --- TIER 3: Keeper's Cozy Gabled Cottage, Chimney & Cliffside Stone Steps ---
  addBeveledBlock(tierGroups[2], 1.18, 0.74, 0.94, cream, 0.88, 1.32, 0.26, {
    bevel: 0.02,
    seed: 250,
  });
  addGabledRoof(tierGroups[2], {
    x: 0.88,
    y: 1.68,
    z: 0.26,
    width: 1.0,
    depth: 1.22,
    height: 0.54,
    roofColor: cottageRoofColor,
    bargeColor: woodDark,
    wallFillColor: cream,
    rotY: Math.PI / 2,
    seed: 251,
  });
  // Painted harbor shutters accented by task tone
  for (const sx of [0.68, 1.08]) {
    addBeveledBlock(tierGroups[2], 0.08, 0.28, 0.04, shutterAccent, sx, 1.38, 0.74, {
      bevel: 0.006,
      seed: 254,
    });
  }
  // Stone cottage chimney
  addBeveledBlock(tierGroups[2], 0.22, 0.62, 0.22, slate, 1.24, 1.98, -0.02, {
    bevel: 0.015,
    seed: 252,
  });
  addBeveledBlock(tierGroups[2], 0.28, 0.08, 0.28, basalt, 1.24, 2.31, -0.02, {
    bevel: 0.01,
    seed: 253,
  });
  // Warm mullioned cottage windows
  addWindow(tierGroups[2], { x: 0.88, y: 1.38, z: 0.74, w: 0.26, h: 0.28, frameColor: slate });
  addWindow(tierGroups[2], {
    x: 1.48,
    y: 1.38,
    z: 0.26,
    w: 0.26,
    h: 0.28,
    rotY: Math.PI / 2,
    frameColor: slate,
  });
  // Stone cliffside stairs rising from harbor pier up to cottage yard
  addCarvedStairs(tierGroups[2], {
    steps: 6,
    width: 0.54,
    totalHeight: 0.94,
    totalDepth: 0.98,
    color: 0x7b8596,
    cheekColor: basalt,
    x: 1.56,
    y: 0.08,
    z: 0.26,
    rotY: -Math.PI / 2,
    seed: 258,
  });

  // --- TIER 4: Upper Tapered Striped Shaft & Corbeled Iron Catwalk Gallery ---
  addShaded(tierGroups[3], new THREE.CylinderGeometry(0.67, 0.76, 0.64, 8), cream, {
    x: lx,
    y: 2.7,
    z: lz,
    ry: Math.PI / 8,
    seed: 260,
  });
  addShaded(tierGroups[3], new THREE.CylinderGeometry(0.6, 0.67, 0.54, 8), crimson, {
    x: lx,
    y: 3.28,
    z: lz,
    ry: Math.PI / 8,
    seed: 261,
  });
  // Corbel brackets supporting cantilevered iron gallery deck
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      tierGroups[3],
      0.1,
      0.22,
      0.18,
      slate,
      lx + Math.cos(a) * 0.68,
      3.5,
      lz + Math.sin(a) * 0.68,
      { ry: -a + Math.PI / 2, seed: 264 + i },
    );
  }
  addShaded(tierGroups[3], new THREE.CylinderGeometry(0.88, 0.78, 0.14, 8), slate, {
    x: lx,
    y: 3.62,
    z: lz,
    ry: Math.PI / 8,
    seed: 262,
  });
  // Full octagonal iron handrail + vertical stanchions
  const railMat = matte(0x283242, 0.65, 0.35);
  addMesh(
    tierGroups[3],
    new THREE.TorusGeometry(0.8, 0.022, 5, 8),
    railMat,
    lx,
    3.92,
    lz,
  ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(
      tierGroups[3],
      new THREE.CylinderGeometry(0.02, 0.02, 0.28, 4),
      railMat,
      lx + Math.cos(a) * 0.8,
      3.78,
      lz + Math.sin(a) * 0.8,
    );
  }

  // --- TIER 5: Mullioned Lantern Room, Fresnel Prism Core & Silky Volumetric 360° Beams ---
  // Internal glowing Fresnel lighthouse lens
  addMesh(
    tierGroups[4],
    new THREE.CylinderGeometry(0.46, 0.48, 0.56, 8),
    emissiveGlow(0xffe184, 1.35),
    lx,
    3.98,
    lz,
    false,
    false,
  );
  // Crisp dark-iron lantern cage mullions framing the glass room
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addMesh(
      tierGroups[4],
      new THREE.BoxGeometry(0.04, 0.6, 0.04),
      railMat,
      lx + Math.cos(a) * 0.5,
      3.98,
      lz + Math.sin(a) * 0.5,
    );
  }
  addShaded(tierGroups[4], new THREE.CylinderGeometry(0.56, 0.56, 0.07, 8), slate, {
    x: lx,
    y: 4.28,
    z: lz,
    ry: Math.PI / 8,
    seed: 270,
  });

  // Rotating dual soft-fading volumetric light beams (silky feathered dissipation)
  const beamPivot = new THREE.Group();
  beamPivot.position.set(lx, 4.0, lz);
  const mainBeam = createVolumetricBeam({
    topRadius: 0.16,
    bottomRadius: 0.94,
    height: 4.1,
    radialSegs: 12,
    color: 0xffebb0,
    opacity: 0.22,
  });
  mainBeam.geometry.rotateZ(Math.PI / 2);
  mainBeam.geometry.translate(2.2, 0, 0);
  addMesh(beamPivot, mainBeam.geometry, mainBeam.material, 0, 0, 0, false, false);

  const oppBeam = createVolumetricBeam({
    topRadius: 0.14,
    bottomRadius: 0.74,
    height: 3.2,
    radialSegs: 10,
    color: 0xffe49a,
    opacity: 0.14,
  });
  oppBeam.geometry.rotateZ(-Math.PI / 2);
  oppBeam.geometry.translate(-1.75, 0, 0);
  addMesh(beamPivot, oppBeam.geometry, oppBeam.material, 0, 0, 0, false, false);
  tierGroups[4].add(beamPivot);

  // --- TIER 6: Standing-Seam Copper Cupola Dome, Brass Weather Finial & Coastal Pines ---
  const domeGeo = loftProfile(
    [
      { y: 0, rx: 0.64, rz: 0.64 },
      { y: 0.22, rx: 0.54, rz: 0.54 },
      { y: 0.46, rx: 0.34, rz: 0.34 },
      { y: 0.66, rx: 0.08, rz: 0.08 },
    ],
    8,
    { angleOffset: Math.PI / 8 },
  );
  addShaded(tierGroups[5], domeGeo, copper, {
    x: lx,
    y: 4.3,
    z: lz,
    roughness: 0.62,
    metalness: 0.25,
    jitter: 0.04,
    seed: 280,
  });
  // Standing-seam brass ribs arcing over the 8-sided patina copper cupola
  const brassMat = matte(brass, 0.38, 0.58);
  for (let i = 0; i < 4; i++) {
    const rib = addMesh(
      tierGroups[5],
      new THREE.TorusGeometry(0.58, 0.016, 4, 12, Math.PI),
      brassMat,
      lx,
      4.34,
      lz,
    );
    rib.rotation.y = (i * Math.PI) / 4 + Math.PI / 8;
    rib.scale.set(1.02, 1.12, 1.02);
  }
  addMesh(tierGroups[5], new THREE.OctahedronGeometry(0.11, 0), brassMat, lx, 5.02, lz);
  addMesh(tierGroups[5], new THREE.CylinderGeometry(0.02, 0.032, 0.44, 5), brassMat, lx, 5.24, lz);
  // Two windswept sculpted coastal pines
  addSculptedPine(tierGroups[5], -1.32, 0.96, 0.64, 0.74, 0x267550, 285);
  addSculptedPine(tierGroups[5], -1.18, 0.96, -1.08, 0.88, 0x1e6343, 295);

  // --- THRESHOLD 1 (>=3): Soft Harbor Mist Glow ---
  const harborBeam = createVolumetricBeam({
    topRadius: 0.25,
    bottomRadius: 1.05,
    height: 2.2,
    radialSegs: 10,
    color: 0xffd27a,
    opacity: 0.16,
  });
  addMesh(raysGroup, harborBeam.geometry, harborBeam.material, 0.88, 2.25, 0.26, false, false);

  // --- THRESHOLD 3 (>=6): Flapping Low-Poly Sea Gulls & Coastal Clouds ---
  const gullsOrbit = new THREE.Group();
  gullsOrbit.position.set(lx, 4.65, lz);
  const gullWings: { l: THREE.Mesh; r: THREE.Mesh; phase: number }[] = [];
  const gullMat = matte(cream, 0.88, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gull = new THREE.Group();
    addMesh(gull, new THREE.BoxGeometry(0.06, 0.04, 0.16), gullMat, 0, 0, 0, false, false);
    const wingL = addMesh(
      gull,
      new THREE.BoxGeometry(0.24, 0.024, 0.09),
      gullMat,
      -0.13,
      0.01,
      0,
      false,
      false,
    );
    const wingR = addMesh(
      gull,
      new THREE.BoxGeometry(0.24, 0.024, 0.09),
      gullMat,
      0.13,
      0.01,
      0,
      false,
      false,
    );
    gull.position.set(Math.cos(a) * 1.98, (i % 2) * 0.36, Math.sin(a) * 1.98);
    gull.rotation.y = -a;
    gullsOrbit.add(gull);
    gullWings.push({ l: wingL, r: wingR, phase: i * 1.4 });
  }
  crownGroup.add(gullsOrbit);
  addSculptedCloud(crownGroup, -3.05, 4.15, -1.45, 0.82, 0xfaf7f2, 305);
  addSculptedCloud(crownGroup, 2.95, 3.85, -1.75, 0.66, 0xfaf7f2, 315);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffd272, 0, 7.5, 1.5);
  hearthLight.position.set(0.35, 3.65, 0.35);
  root.add(hearthLight);

  return {
    root,
    islandGroup,
    blueprintGroup,
    tierGroups,
    raysGroup,
    crownGroup,
    lanternMeshes,
    hearthLight,
    atmosphere: {
      dayBg: 0xe4eff7,
      goldenBg: 0xf7dfc7,
      twilightBg: 0x152238,
      darkBg: 0x0e1628,
      sunColor: 0xfff8eb,
      hemiSky: 0xdff2ff,
      hemiGround: 0x266d85,
    },
    animate: (t, builtCount) => {
      seaDisc.position.y = Math.sin(t * 1.5) * 0.035;
      foamRing.scale.setScalar(1 + Math.sin(t * 1.8) * 0.045);
      foamMat.opacity = 0.4 + Math.sin(t * 1.8) * 0.16;
      boat.position.y = -0.02 + Math.sin(t * 2.2) * 0.055;
      boat.rotation.z = Math.sin(t * 1.8) * 0.085;
      boat.rotation.x = Math.cos(t * 1.5) * 0.04;
      beamPivot.rotation.y = t * 0.82;
      gullsOrbit.rotation.y = -t * 0.42;
      gullsOrbit.position.y = 4.65 + Math.sin(t * 1.3) * 0.14;
      gullWings.forEach((gw) => {
        const flap = Math.sin(t * 5.2 + gw.phase) * 0.28 + 0.18;
        gw.l.rotation.z = flap;
        gw.r.rotation.z = -flap;
      });
      hearthLight.intensity = builtCount >= 3 ? 1.25 + Math.sin(t * 2.4) * 0.18 : 0;
    },
  };
}
