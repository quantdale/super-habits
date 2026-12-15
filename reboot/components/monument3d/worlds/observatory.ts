import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addFlutedColumn,
  addGoldenMotes,
  addMesh,
  addSculptedPine,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createSkyLanterns,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  toneColor,
  type BuiltStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

/**
 * 4. THURSDAY — CELESTIAL OBSERVATORY (Ribbed Split Dome, Brass Refractor & Armillary)
 */
export function buildObservatory(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const ivory = 0xf0eadc;
  const ivoryWarm = 0xddd4c2;
  const slate = 0x323a56;
  const brass = 0xdfa73c;
  const accent = toneColor(tones, 1, 0x6f52d9);
  const accentRing = toneColor(tones, 0, 0x3b63bf);

  // Craggy midnight-slate alpine peak island
  buildSculptedIsland(islandGroup, {
    topColor: 0x3a4362,
    rimColor: 0x4b557a,
    rockColor: 0x252c44,
    deepRockColor: 0x1c2236,
    radius: 3.25,
    depth: 1.95,
    sides: 10,
    cragginess: 0.25,
    seed: 401,
  });
  // Bespoke octagonal observatory drum + dome wireframe silhouette (0/6 blueprint)
  addBlueprintCylinder(blueprintGroup, 1.32, 1.44, 1.5, 8, 0, 1.12, 0, 0x9a80f5);
  addBlueprintCylinder(blueprintGroup, 0.85, 1.28, 0.95, 10, 0, 2.34, 0, 0x9a80f5);
  addBlueprintCone(blueprintGroup, 0.85, 0.45, 10, 0, 3.04, 0, 0x9a80f5);

  const brassMat = matte(brass, 0.36, 0.62);

  // --- TIER 1: Octagonal Celestial Compass Courtyard with Brass Zodiac Ring ---
  addShaded(tierGroups[0], new THREE.CylinderGeometry(2.38, 2.54, 0.24, 8), ivory, {
    y: 0.24,
    ry: Math.PI / 8,
    seed: 410,
  });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(1.98, 2.02, 0.04, 8), slate, {
    y: 0.37,
    ry: Math.PI / 8,
    seed: 411,
  });
  addMesh(
    tierGroups[0],
    new THREE.TorusGeometry(1.78, 0.052, 6, 24),
    brassMat,
    0,
    0.4,
    0,
  ).rotation.x = Math.PI / 2;
  // 8 radial brass compass pointer ticks around the terrace
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBeveledBlock(
      tierGroups[0],
      0.07,
      0.04,
      0.28,
      brass,
      Math.sin(a) * 1.95,
      0.39,
      Math.cos(a) * 1.95,
      { ry: a, roughness: 0.38, metalness: 0.58, seed: 415 + i },
    );
  }
  addCarvedStairs(tierGroups[0], {
    steps: 4,
    width: 0.98,
    totalHeight: 0.36,
    totalDepth: 0.76,
    color: ivory,
    cheekColor: ivoryWarm,
    x: 0,
    y: 0.08,
    z: 2.38,
    seed: 424,
  });

  // --- TIER 2: Buttressed Stone Observatory Drum, Clerestory Lancets & Brass Portal ---
  addShaded(tierGroups[1], new THREE.CylinderGeometry(1.32, 1.44, 1.48, 8), ivory, {
    y: 1.12,
    ry: Math.PI / 8,
    seed: 430,
  });
  // Dark slate frieze band & molded cornice
  addShaded(tierGroups[1], new THREE.CylinderGeometry(1.4, 1.4, 0.14, 8), slate, {
    y: 1.72,
    ry: Math.PI / 8,
    seed: 431,
  });
  // 6 stepped classical flying buttresses anchoring the drum
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.52;
    const buttress = new THREE.Group();
    buttress.rotation.y = a;
    addBeveledBlock(buttress, 0.28, 0.62, 0.46, ivoryWarm, 0, 0.68, 1.38, { seed: 435 + i });
    addBeveledBlock(buttress, 0.22, 0.66, 0.32, ivory, 0, 1.24, 1.32, { seed: 441 + i });
    addBeveledBlock(buttress, 0.24, 0.08, 0.36, slate, 0, 1.6, 1.32, { seed: 447 + i });
    tierGroups[1].add(buttress);
  }
  // Glowing brass-framed observatory entrance portal + upper clerestory windows
  addBeveledBlock(tierGroups[1], 0.58, 0.82, 0.22, slate, 0, 0.79, 1.34, { seed: 454 });
  addMesh(
    tierGroups[1],
    new THREE.BoxGeometry(0.4, 0.66, 0.08),
    emissiveGlow(0xffcf70, 1.25),
    0,
    0.76,
    1.44,
    false,
    false,
  );
  for (const ang of [-Math.PI / 2, Math.PI / 2, Math.PI]) {
    addWindow(tierGroups[1], {
      x: Math.sin(ang) * 1.32,
      y: 1.26,
      z: Math.cos(ang) * 1.32,
      w: 0.22,
      h: 0.34,
      rotY: ang,
      glowColor: 0xffd27a,
      frameColor: slate,
    });
  }

  // --- TIER 3: Stargazer Balcony Parapet & Twin Orbiting Astrolabe Pillars ---
  addShaded(tierGroups[2], new THREE.CylinderGeometry(1.66, 1.48, 0.16, 8), slate, {
    y: 1.88,
    ry: Math.PI / 8,
    seed: 460,
  });
  // Sculpted stone balcony parapet ring + 8 brass corner finials
  addMesh(
    tierGroups[2],
    new THREE.TorusGeometry(1.54, 0.04, 5, 8),
    brassMat,
    0,
    2.1,
    0,
  ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addBeveledBlock(
      tierGroups[2],
      0.1,
      0.24,
      0.1,
      ivoryWarm,
      Math.cos(a) * 1.54,
      2.02,
      Math.sin(a) * 1.54,
      { seed: 462 + i },
    );
  }
  const astrolabeOrbs: THREE.Group[] = [];
  for (const sx of [-1.74, 1.74]) {
    addFlutedColumn(tierGroups[2], sx, 0.36, 0.66, {
      height: 0.94,
      radius: 0.13,
      shaftColor: ivory,
      trimColor: ivoryWarm,
      capitalAccent: brass,
      seed: sx > 0 ? 472 : 478,
    });
    const orbG = new THREE.Group();
    orbG.position.set(sx, 1.54, 0.66);
    addMesh(
      orbG,
      new THREE.OctahedronGeometry(0.15, 0),
      emissiveGlow(0x9f84f8, 1.3),
      0,
      0,
      0,
      false,
      false,
    );
    addMesh(orbG, new THREE.TorusGeometry(0.24, 0.018, 5, 12), brassMat, 0, 0, 0);
    tierGroups[2].add(orbG);
    astrolabeOrbs.push(orbG);
  }

  // --- TIER 4: Ribbed Segmented Split Dome + Multi-Stage Brass Refractor Telescope ---
  const domeL = addShaded(
    tierGroups[3],
    new THREE.SphereGeometry(1.26, 10, 7, 0, Math.PI * 0.86, 0, Math.PI / 2),
    ivory,
    { x: -0.09, y: 1.94, ry: 0.22, jitter: 0.025, seed: 485 },
  );
  const domeR = addShaded(
    tierGroups[3],
    new THREE.SphereGeometry(1.26, 10, 7, Math.PI * 1.14, Math.PI * 0.86, 0, Math.PI / 2),
    ivory,
    { x: 0.09, y: 1.94, ry: 0.22, jitter: 0.025, seed: 486 },
  );
  void domeL;
  void domeR;
  // Dark slate dome base skirt ring, brass meridian ribs & sliding shutter rails flanking slit
  addShaded(tierGroups[3], new THREE.CylinderGeometry(1.3, 1.32, 0.14, 10), slate, {
    y: 1.99,
    seed: 487,
  });
  for (const sx of [-0.26, 0.26]) {
    const rib = addMesh(
      tierGroups[3],
      new THREE.TorusGeometry(1.26, 0.036, 5, 14, Math.PI),
      brassMat,
      sx,
      1.95,
      0,
    );
    rib.rotation.y = Math.PI / 2;
    // Projecting dark slate sliding shutter panels parked just beside the dome opening
    const shutter = addMesh(
      tierGroups[3],
      new THREE.TorusGeometry(1.29, 0.048, 4, 12, Math.PI * 0.78),
      matte(slate, 0.65, 0.35),
      sx * 1.32,
      1.96,
      0,
    );
    shutter.rotation.y = Math.PI / 2;
    shutter.rotation.z = 0.18;
  }
  // Meridian architectural ribs arcing symmetrically over the outer ivory dome shells
  for (const ang of [Math.PI * 0.18, Math.PI * 0.36, -Math.PI * 0.18, -Math.PI * 0.36]) {
    const mRib = addMesh(
      tierGroups[3],
      new THREE.TorusGeometry(1.26, 0.022, 4, 12, Math.PI),
      matte(ivoryWarm, 0.82, 0.08),
      0,
      1.95,
      0,
    );
    mRib.rotation.y = ang;
  }

  // Multi-stage sculpted brass refractor telescope aiming skyward through slit
  const scope = new THREE.Group();
  scope.position.set(0, 2.52, 0.14);
  scope.rotation.x = -0.66;
  // Equatorial mount cradle + counterweight
  addMesh(
    scope,
    new THREE.CylinderGeometry(0.12, 0.14, 0.26, 8),
    matte(slate, 0.6, 0.4),
    0,
    -0.1,
    0,
  );
  // Stepped telescope optical tube + dew shield + glowing sapphire objective lens
  const tubeGeo = loftProfile(
    [
      { y: -0.25, rx: 0.11, rz: 0.11 },
      { y: 0.05, rx: 0.21, rz: 0.21 },
      { y: 0.85, rx: 0.155, rz: 0.155 },
      { y: 1.15, rx: 0.145, rz: 0.145 },
      { y: 1.42, rx: 0.185, rz: 0.185 },
    ],
    8,
  );
  addShaded(scope, tubeGeo, brass, { roughness: 0.36, metalness: 0.62, seed: 490 });
  // Decorative accent bands, side brass finder-scope & counterweight rod on equatorial mount
  addShaded(scope, new THREE.CylinderGeometry(0.195, 0.195, 0.14, 8), accent, {
    y: 1.34,
    seed: 491,
  });
  // Parallel miniature brass finder-scope mounted on twin bracket rings
  addShaded(scope, new THREE.CylinderGeometry(0.045, 0.055, 0.56, 6), brass, {
    x: 0.24,
    y: 0.52,
    roughness: 0.35,
    metalness: 0.65,
    seed: 492,
  });
  for (const by of [0.34, 0.68]) {
    addMesh(scope, new THREE.BoxGeometry(0.16, 0.035, 0.035), matte(slate, 0.6, 0.4), 0.16, by, 0);
  }
  // Equatorial counterweight shaft & machined brass counterweights
  addMesh(
    scope,
    new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6),
    matte(slate, 0.5, 0.5),
    -0.24,
    0.04,
    0,
  ).rotation.z = Math.PI / 2;
  addShaded(scope, new THREE.CylinderGeometry(0.095, 0.095, 0.09, 8), brass, {
    x: -0.38,
    y: 0.04,
    rz: Math.PI / 2,
    roughness: 0.38,
    metalness: 0.6,
    seed: 493,
  });
  addMesh(
    scope,
    new THREE.CylinderGeometry(0.15, 0.15, 0.04, 8),
    emissiveGlow(0x7cd4ff, 1.15),
    0,
    1.44,
    0,
    false,
    false,
  );
  tierGroups[3].add(scope);

  // --- TIER 5: Engraved Twin Gimbaled Brass & Lapis Armillary Rings ---
  const ringOuter = new THREE.Group();
  ringOuter.position.set(0, 2.74, 0);
  addMesh(ringOuter, new THREE.TorusGeometry(1.78, 0.055, 6, 24), brassMat, 0, 0, 0);
  addMesh(ringOuter, new THREE.TorusGeometry(1.68, 0.022, 5, 24), brassMat, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    addMesh(
      ringOuter,
      new THREE.OctahedronGeometry(isCardinal ? 0.12 : 0.065, 0),
      isCardinal ? emissiveGlow(0xffe08a, 1.3) : brassMat,
      Math.cos(a) * 1.78,
      Math.sin(a) * 1.78,
      0,
    );
  }
  const ringInner = new THREE.Group();
  ringInner.position.set(0, 2.74, 0);
  addMesh(
    ringInner,
    new THREE.TorusGeometry(1.44, 0.044, 6, 20),
    matte(accentRing, 0.48, 0.4),
    0,
    0,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addMesh(
      ringInner,
      new THREE.OctahedronGeometry(0.085, 0),
      emissiveGlow(0xc8b5ff, 1.2),
      Math.cos(a) * 1.44,
      Math.sin(a) * 1.44,
      0,
    );
  }
  tierGroups[4].add(ringOuter, ringInner);

  // --- TIER 6: Alpine Pines & Sculpted Faceted Crescent Moon! ---
  addSculptedPine(tierGroups[5], -2.18, 0.12, -1.16, 0.9, 0x245652, 495);
  addSculptedPine(tierGroups[5], 2.16, 0.12, -1.06, 0.82, 0x1e4a47, 505);

  const moonPivot = new THREE.Group();
  moonPivot.position.set(0, 4.35, 0);
  // True sculpted faceted crescent moon extrusion (NOT a plain sphere!)
  const crescentShape = new THREE.Shape();
  const outerR = 0.42;
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI * 0.72 + (i / segs) * Math.PI * 1.44;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) crescentShape.moveTo(x, y);
    else crescentShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -Math.PI * 0.58 + (i / segs) * Math.PI * 1.16;
    const x = 0.16 + Math.cos(a) * (outerR * 0.82);
    const y = Math.sin(a) * (outerR * 0.82);
    crescentShape.lineTo(x, y);
  }
  crescentShape.closePath();
  const moonGeo = new THREE.ExtrudeGeometry(crescentShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  moonGeo.translate(0, 0, -0.06);
  const moonMesh = addMesh(
    moonPivot,
    moonGeo,
    emissiveGlow(0xf8e7bd, 1.1),
    2.1,
    0,
    0,
    false,
    false,
  );
  moonMesh.rotation.z = 0.28;
  // Twin orbiting starlets flanking the crescent moon
  addMesh(
    moonPivot,
    new THREE.OctahedronGeometry(0.09, 0),
    emissiveGlow(0xffe08a, 1.35),
    1.62,
    0.26,
    0.18,
    false,
    false,
  );
  addMesh(
    moonPivot,
    new THREE.OctahedronGeometry(0.06, 0),
    emissiveGlow(0xc8b5ff, 1.3),
    2.45,
    -0.34,
    -0.16,
    false,
    false,
  );
  tierGroups[5].add(moonPivot);

  // --- THRESHOLD 1 (>=3): Soft-Fading Crystalline Lavender Starbeam ---
  const beam = createVolumetricBeam({
    topRadius: 0.18,
    bottomRadius: 0.82,
    height: 4.4,
    radialSegs: 12,
    color: 0xb69ef8,
    opacity: 0.24,
  });
  const starbeam = addMesh(raysGroup, beam.geometry, beam.material, 0, 3.4, 0, false, false);

  // --- THRESHOLD 3 (>=6): Orbiting Diamond Stars ---
  const stars = addGoldenMotes(crownGroup, 18, 0xf8e7bd, 4.4, 1.6, 5.2);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0x9a80f5, 0, 7.2, 1.5);
  hearthLight.position.set(0, 2.25, 1.25);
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
      dayBg: 0xe4e6f5,
      goldenBg: 0x332c52,
      twilightBg: 0x141832,
      darkBg: 0x0d1022,
      sunColor: 0xffe8c8,
      hemiSky: 0xc2b8f5,
      hemiGround: 0x242a47,
    },
    animate: (t, builtCount) => {
      ringOuter.rotation.y = t * 0.5;
      ringOuter.rotation.x = Math.sin(t * 0.38) * 0.32 + 0.38;
      ringInner.rotation.z = -t * 0.68;
      ringInner.rotation.x = 1.08;
      astrolabeOrbs.forEach((orb, idx) => {
        orb.rotation.y = t * (idx === 0 ? 0.9 : -0.9);
        orb.position.y = 1.54 + Math.sin(t * 2.0 + idx * 2) * 0.05;
      });
      moonPivot.rotation.y = t * 0.24;
      starbeam.rotation.y = t * 0.35;
      (starbeam.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(t * 2.1) * 0.05;
      stars.forEach((s) => {
        const d = s.userData as { baseY: number; phase: number; speed: number };
        s.rotation.y = t * 1.4 + d.phase;
        s.scale.setScalar(0.68 + Math.sin(t * 2.4 + d.phase) * 0.28);
      });
      hearthLight.intensity = builtCount >= 3 ? 1.35 : 0;
    },
  };
}
