import * as THREE from 'three';
import {
  addArchFacade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addGoldenMotes,
  addMesh,
  addSculptedCloud,
  addSculptedCypress,
  addShaded,
  buildSculptedIsland,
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
 * 7. SUNDAY — FLOATING SKY BELFRY (Pointed Gothic Arches, Lathe Bronze Bell & Sky Islets)
 */
export function buildBelfry(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const ivory = 0xf5f1e8;
  const stoneTrim = 0xd6cfc2;
  const cobaltRoof = 0x355ec9;
  const cobaltDark = 0x234294;
  const brass = 0xdfa73c;
  const obeliskAccent = toneColor(tones, 0, 0x3b63bf);
  const keystoneAccent = toneColor(tones, 2, 0x3b63bf);

  // Dramatic tall inverted crystalline-slate sky spire island
  buildSculptedIsland(islandGroup, {
    topColor: 0xe9e4da,
    rimColor: 0xc2cbd9,
    rockColor: 0x8d99b0,
    deepRockColor: 0x6f7c94,
    radius: 2.85,
    depth: 2.35,
    sides: 9,
    cragginess: 0.28,
    seed: 701,
  });
  // Bespoke towering Gothic belfry hall + bell chamber + spire wireframe (0/6 blueprint)
  addBlueprintBox(blueprintGroup, 1.72, 1.72, 1.72, 0, 1.24, 0, 0x3464dc);
  addBlueprintBox(blueprintGroup, 1.36, 1.42, 1.36, 0, 2.9, 0, 0x3464dc);
  addBlueprintCone(blueprintGroup, 1.12, 1.54, 4, 0, 4.46, 0, 0x3464dc, Math.PI / 4);

  const brassMat = matte(brass, 0.34, 0.65);

  // --- TIER 1: Octagonal Sky Plaza, Inlaid Compass & Four Lantern Obelisks ---
  addShaded(tierGroups[0], new THREE.CylinderGeometry(1.92, 2.04, 0.26, 8), ivory, {
    y: 0.24,
    ry: Math.PI / 8,
    seed: 710,
  });
  addShaded(tierGroups[0], new THREE.CylinderGeometry(1.36, 1.38, 0.04, 8), stoneTrim, {
    y: 0.38,
    ry: Math.PI / 8,
    seed: 711,
  });
  addMesh(
    tierGroups[0],
    new THREE.TorusGeometry(1.12, 0.032, 5, 16),
    brassMat,
    0,
    0.4,
    0,
  ).rotation.x = Math.PI / 2;

  for (const [ox, oz] of [
    [-1.18, -1.18],
    [1.18, -1.18],
    [-1.18, 1.18],
    [1.18, 1.18],
  ]) {
    addBeveledBlock(tierGroups[0], 0.3, 0.14, 0.3, stoneTrim, ox, 0.42, oz, { seed: 715 });
    addBeveledBlock(tierGroups[0], 0.22, 0.56, 0.22, ivory, ox, 0.74, oz, { seed: 716 });
    addShaded(tierGroups[0], new THREE.ConeGeometry(0.15, 0.28, 4), obeliskAccent, {
      x: ox,
      y: 1.16,
      z: oz,
      ry: Math.PI / 4,
      seed: 717,
    });
    addMesh(
      tierGroups[0],
      new THREE.OctahedronGeometry(0.06, 0),
      emissiveGlow(0x88dcff, 1.3),
      ox,
      1.36,
      oz,
      false,
      false,
    );
  }

  // --- TIER 2: Soaring Four-Face Pointed Gothic Belfry Hall, Archivolts & Flying Buttresses ---
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addArchFacade(tierGroups[1], {
      x: Math.sin(a) * 0.72,
      y: 0.38,
      z: Math.cos(a) * 0.72,
      rotY: a,
      width: 1.62,
      height: 1.66,
      depth: 0.2,
      archWidth: 1.06,
      archHeight: 1.32,
      style: 'pointed',
      color: ivory,
      archivoltColor: stoneTrim,
      keystoneColor: keystoneAccent,
      seed: 720 + i * 5,
    });
  }
  // Corner Gothic pier pilasters, flying buttress flyers from obelisks & molded upper cornice
  for (const [px, pz] of [
    [-0.78, -0.78],
    [0.78, -0.78],
    [-0.78, 0.78],
    [0.78, 0.78],
  ]) {
    addBeveledBlock(tierGroups[1], 0.24, 1.72, 0.24, stoneTrim, px, 1.24, pz, {
      bevel: 0.02,
      seed: 735,
    });
    // Graceful Gothic flying buttress strut springing from corner obelisk into upper belfry pier!
    const ang = Math.atan2(px, pz);
    const flyer = new THREE.Group();
    flyer.rotation.y = ang;
    addBeveledBlock(flyer, 0.11, 0.14, 0.74, ivory, 0, 1.32, 1.38, {
      bevel: 0.012,
      rx: 0.68,
      seed: 737,
    });
    addBeveledBlock(flyer, 0.075, 0.08, 0.66, stoneTrim, 0, 1.16, 1.4, {
      bevel: 0.008,
      rx: 0.68,
      seed: 738,
    });
    tierGroups[1].add(flyer);
  }
  addBeveledBlock(tierGroups[1], 1.88, 0.2, 1.88, stoneTrim, 0, 2.08, 0, {
    bevel: 0.025,
    seed: 736,
  });

  // Levitating azure crystal suspended inside a slowly turning brass gimbal cradle!
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0, 1.02, 0);
  const crystalCore = addMesh(
    crystalGroup,
    new THREE.OctahedronGeometry(0.22, 0),
    emissiveGlow(0x74d8ff, 1.35),
    0,
    0,
    0,
    false,
    false,
  );
  crystalCore.scale.set(0.82, 1.32, 0.82);
  const crystalRing = addMesh(
    crystalGroup,
    new THREE.TorusGeometry(0.36, 0.022, 5, 16),
    brassMat,
    0,
    0,
    0,
  );
  tierGroups[1].add(crystalGroup);

  // --- TIER 3: Spiraling Floating Alabaster Steps with Brass Rail Posts ---
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 1.55;
    const stepG = new THREE.Group();
    stepG.position.set(Math.cos(a) * 1.42, 0.44 + i * 0.18, Math.sin(a) * 1.42);
    stepG.rotation.y = -a;
    addBeveledBlock(stepG, 0.56, 0.1, 0.28, ivory, 0, 0, 0, { bevel: 0.014, seed: 740 + i });
    // Tapered stone corbel wedge under each floating step
    addShaded(stepG, new THREE.ConeGeometry(0.11, 0.16, 4), stoneTrim, {
      y: -0.12,
      rx: Math.PI,
      ry: Math.PI / 4,
      seed: 750 + i,
    });
    // Slender brass handrail post on outer step edge
    addMesh(stepG, new THREE.CylinderGeometry(0.016, 0.016, 0.34, 4), brassMat, 0.22, 0.2, 0);
    tierGroups[2].add(stepG);
  }

  // --- TIER 4: Upper Pointed-Arch Bell Chamber, Archivolts & Corner Gothic Pinnacles ---
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addArchFacade(tierGroups[3], {
      x: Math.sin(a) * 0.58,
      y: 2.18,
      z: Math.cos(a) * 0.58,
      rotY: a,
      width: 1.34,
      height: 1.4,
      depth: 0.18,
      archWidth: 0.88,
      archHeight: 1.12,
      style: 'pointed',
      color: ivory,
      archivoltColor: stoneTrim,
      seed: 760 + i * 4,
    });
  }
  for (const [px, pz] of [
    [-0.64, -0.64],
    [0.64, -0.64],
    [-0.64, 0.64],
    [0.64, 0.64],
  ]) {
    addBeveledBlock(tierGroups[3], 0.2, 1.44, 0.2, stoneTrim, px, 2.9, pz, { seed: 775 });
    // Miniature Gothic corner spirelet pinnacles rising past the eaves!
    addShaded(tierGroups[3], new THREE.ConeGeometry(0.11, 0.42, 4), cobaltDark, {
      x: px * 1.16,
      y: 3.84,
      z: pz * 1.16,
      ry: Math.PI / 4,
      seed: 776,
    });
  }
  addBeveledBlock(tierGroups[3], 1.62, 0.18, 1.62, stoneTrim, 0, 3.62, 0, {
    bevel: 0.022,
    seed: 778,
  });

  // --- TIER 5: Lathe-Sculpted Bronze Sanctuary Bell & Expanding Chime Halo ---
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 3.5, 0);
  // Timber bell headstock yoke beam
  addBeveledBlock(bellPivot, 0.52, 0.12, 0.14, 0x5c4230, 0, -0.06, 0, { seed: 780 });
  // Authentic Lathe-profiled sanctuary bronze bell (crown -> waist -> flared sound bow!)
  const bellPts = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.15, -0.04),
    new THREE.Vector2(0.18, -0.14),
    new THREE.Vector2(0.21, -0.32),
    new THREE.Vector2(0.32, -0.48),
    new THREE.Vector2(0.41, -0.58),
    new THREE.Vector2(0.37, -0.6),
    new THREE.Vector2(0.28, -0.5),
  ];
  const bellGeo = new THREE.LatheGeometry(bellPts, 10);
  addShaded(bellPivot, bellGeo, brass, {
    y: -0.14,
    roughness: 0.34,
    metalness: 0.64,
    jitter: 0.03,
    seed: 781,
  });
  // Embossed decorative bronze sound-bow band rings on the sanctuary bell
  for (const [ry, rr] of [
    [-0.42, 0.235],
    [-0.68, 0.385],
  ] as const) {
    addMesh(bellPivot, new THREE.TorusGeometry(rr, 0.015, 4, 10), brassMat, 0, ry, 0).rotation.x =
      Math.PI / 2;
  }
  // Glowing bell clapper bob
  addMesh(
    bellPivot,
    new THREE.OctahedronGeometry(0.1, 0),
    emissiveGlow(0xffe082, 1.3),
    0,
    -0.78,
    0,
    false,
    false,
  );
  tierGroups[4].add(bellPivot);

  const chimeMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chimeRing = addMesh(
    tierGroups[4],
    new THREE.TorusGeometry(0.72, 0.028, 5, 20),
    chimeMat,
    0,
    2.88,
    0,
    false,
    false,
  );
  chimeRing.rotation.x = Math.PI / 2;

  // --- TIER 6: Steep Folded Cobalt Spire Roof, Lucarne Gables & Filigree Weather Vane ---
  const spireGeo = loftProfile(
    [
      { y: 0, rx: 1.16, rz: 1.16 },
      { y: 0.36, rx: 0.84, rz: 0.84 },
      { y: 0.98, rx: 0.42, rz: 0.42 },
      { y: 1.52, rx: 0.05, rz: 0.05 },
    ],
    4,
    { angleOffset: Math.PI / 4 },
  );
  addShaded(tierGroups[5], spireGeo, cobaltRoof, {
    y: 3.7,
    jitter: 0.038,
    aoBottom: 0.14,
    seed: 785,
  });
  // Carved diagonal hip ribs with Gothic stone crocket buds climbing all 4 spire corners
  for (let i = 0; i < 4; i++) {
    const ribG = new THREE.Group();
    ribG.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    for (let k = 0; k < 3; k++) {
      const frac = 0.22 + k * 0.27;
      const rr = (1 - frac) * 1.12 + 0.06;
      const yy = 3.74 + frac * 1.46;
      addShaded(ribG, new THREE.OctahedronGeometry(0.055 - k * 0.008, 0), stoneTrim, {
        y: yy,
        z: rr,
        seed: 786 + i * 3 + k,
      });
    }
    tierGroups[5].add(ribG);
  }
  // 4 miniature decorative spire gable lucarnes on the roof flanks
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const g = new THREE.Group();
    g.rotation.y = a;
    addBeveledBlock(g, 0.28, 0.32, 0.24, ivory, 0, 3.98, 0.62, { bevel: 0.015, seed: 788 + i });
    addShaded(g, new THREE.ConeGeometry(0.22, 0.24, 4), cobaltDark, {
      y: 4.24,
      z: 0.62,
      ry: Math.PI / 4,
      seed: 792 + i,
    });
    tierGroups[5].add(g);
  }
  // Ornate brass finial orb & rotating weather vane (framed cleanly within camera presets!)
  addMesh(tierGroups[5], new THREE.OctahedronGeometry(0.1, 0), brassMat, 0, 5.28, 0);
  const vane = new THREE.Group();
  vane.position.set(0, 5.52, 0);
  addMesh(vane, new THREE.CylinderGeometry(0.022, 0.028, 0.42, 5), brassMat, 0, -0.08, 0);
  addMesh(vane, new THREE.BoxGeometry(0.58, 0.05, 0.034), brassMat, 0, 0.06, 0);
  const arrowTip = new THREE.ConeGeometry(0.08, 0.18, 4);
  arrowTip.rotateZ(-Math.PI / 2);
  addMesh(vane, arrowTip, brassMat, 0.34, 0.06, 0);
  tierGroups[5].add(vane);

  // --- THRESHOLD 1 (>=3): Soft Ascending Celestial Light Column ---
  const skyBeam = createVolumetricBeam({
    topRadius: 0.32,
    bottomRadius: 0.96,
    height: 4.6,
    radialSegs: 12,
    color: 0xa8d8ff,
    opacity: 0.18,
  });
  addMesh(raysGroup, skyBeam.geometry, skyBeam.material, 0, 2.55, 0, false, false);

  // --- THRESHOLD 3 (>=6): Orbiting Sculpted Cypress Rocklets & Cloud Ring ---
  const isletsOrbit = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const islet = new THREE.Group();
    islet.position.set(Math.cos(a) * 3.18, 1.42 + i * 0.72, Math.sin(a) * 3.18);
    const rock = displaceWatertight(new THREE.ConeGeometry(0.42, 0.72, 6, 2), {
      radialAmp: 0.08,
      ampY: 0.04,
      seed: 800 + i,
    });
    addShaded(islet, rock, 0x8d99b0, { y: -0.34, rx: Math.PI, jitter: 0.055, seed: 805 + i });
    addShaded(islet, new THREE.CylinderGeometry(0.45, 0.41, 0.14, 6), 0x6ca478, {
      y: 0.05,
      seed: 810 + i,
    });
    addSculptedCypress(islet, 0, 0.1, 0, 0.56, 0x35855c, 815 + i * 5);
    isletsOrbit.add(islet);
  }
  crownGroup.add(isletsOrbit);
  addSculptedCloud(crownGroup, -2.85, 0.6, 1.85, 0.92, 0xfaf7f2, 830);
  addSculptedCloud(crownGroup, 2.95, 0.25, -1.65, 0.84, 0xfaf7f2, 835);
  addSculptedCloud(crownGroup, 0.45, -0.55, 2.75, 0.74, 0xfaf7f2, 840);
  const motes = addGoldenMotes(crownGroup, 16, 0xffe08a);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0x88c8ff, 0, 7.0, 1.5);
  hearthLight.position.set(0, 1.55, 0);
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
      dayBg: 0xe8f0fa,
      goldenBg: 0xf6e4d5,
      twilightBg: 0x19213c,
      darkBg: 0x10162a,
      sunColor: 0xfff8eb,
      hemiSky: 0xe6f2ff,
      hemiGround: 0x7385a6,
    },
    animate: (t, builtCount) => {
      crystalCore.rotation.y = t * 1.05;
      crystalRing.rotation.x = t * 0.7;
      crystalRing.rotation.y = t * 0.45;
      crystalGroup.position.y = 1.02 + Math.sin(t * 2.1) * 0.07;
      bellPivot.rotation.z = Math.sin(t * 2.05) * 0.26;
      const ringPulse = (t * 0.62) % 1;
      chimeRing.scale.setScalar(0.58 + ringPulse * 1.42);
      chimeMat.opacity = (1 - ringPulse) * 0.34;
      vane.rotation.y = Math.sin(t * 0.85) * 0.68;
      isletsOrbit.rotation.y = t * 0.2;
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.25;
      });
      hearthLight.intensity = builtCount >= 3 ? 1.15 : 0;
    },
  };
}
