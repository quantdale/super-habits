import * as THREE from 'three';
import {
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDriftingParticles,
  addGlowingLantern,
  addGoldenMotes,
  addMesh,
  addPalmTree,
  addRibbedDome,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  matte,
  type BuiltMonumentScene,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight } from '@/reboot/studio3d/sculptKit';

/**
 * Day 05 — EMERALD GLASS CONSERVATORY
 * Victorian Cast-Iron Palm House & Crystal Rotunda set on a manicured botanical
 * gravel parterre island, with cream ashlar dwarf wall, curved entrance steps,
 * slender verdigris cast-iron stanchions, translucent faceted ice-glass barrel-vault
 * side wings, soaring central ribbed octagonal crystal dome, ventilated cupola,
 * and brass weathervane.
 */
export function buildDay05Conservatory(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(
    {
      dayBg: 0xeaf4f2,
      goldenBg: 0xf7e6cf,
      twilightBg: 0x1a2a38,
      darkBg: 0x101c26,
      sunColor: 0xfff9eb,
      hemiSky: 0xe6f8f6,
      hemiGround: 0x6f8e79,
    },
    {
      color: 0xffd27a,
      intensity: 0,
      distance: 7.6,
      decay: 1.5,
      x: 0,
      y: 2.0,
      z: 0,
    },
  );
  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Victorian botanical glasshouse palette
  const ashlar = 0xf0e7d6;
  const ashlarWarm = 0xdccfb8;
  const ashlarDeep = 0xc2b49b;
  const verdigris = 0x3b7d72;
  const verdigrisDeep = 0x295952;
  const brass = 0xd9a846;
  const parterreGravel = 0xe4dac6;
  const boxwood = 0x2f7a4e;
  const boxwoodBright = 0x459462;
  const roseCrimson = 0xd94b6b;
  const roseBlush = 0xf294a8;

  const brassMat = matte(brass, 0.36, 0.6);
  const ironMat = matte(verdigris, 0.54, 0.38);
  const iceGlassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xbef0ec),
    emissive: new THREE.Color(0x63c9c4),
    emissiveIntensity: 0.14,
    roughness: 0.18,
    metalness: 0.14,
    transparent: true,
    opacity: 0.44,
    flatShading: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Botanical gravel parterre floating island
  buildSculptedIsland(islandGroup, {
    topColor: parterreGravel,
    rimColor: 0xb8ad98,
    rockColor: 0x8a8376,
    deepRockColor: 0x67635c,
    radius: 3.35,
    depth: 1.85,
    sides: 12,
    cragginess: 0.16,
    seed: 505,
  });

  // Architectural wireframe blueprint silhouette
  addBlueprintBox(blueprintGroup, 4.9, 1.8, 1.36, 0, 1.28, 0, 0x3b7d72);
  addBlueprintCylinder(blueprintGroup, 1.24, 1.28, 2.5, 8, 0, 1.52, 0, 0x3b7d72);
  addBlueprintCylinder(blueprintGroup, 0.92, 1.22, 1.22, 8, 0, 3.35, 0, 0x56b8b2);
  addBlueprintCone(blueprintGroup, 0.42, 0.92, 8, 0, 4.46, 0, 0xd9a846);

  // --- STAGE 1 (0): Botanical Parterre Plinth & Cruciform Stone Foundation ---
  addShaded(stageGroups[0], new THREE.CylinderGeometry(1.42, 1.48, 0.24, 8), ashlarWarm, {
    y: 0.24,
    ry: Math.PI / 8,
    seed: 510,
  });
  addBeveledBlock(stageGroups[0], 4.86, 0.22, 1.44, ashlarWarm, 0, 0.23, 0, {
    bevel: 0.025,
    seed: 512,
  });
  addBeveledBlock(stageGroups[0], 1.18, 0.2, 1.84, ashlar, 0, 0.22, 0.88, {
    bevel: 0.02,
    seed: 514,
  });

  // --- STAGE 2 (1): Curved Grand Victorian Entrance Steps & Pedestal Piers ---
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.06,
    totalHeight: 0.34,
    totalDepth: 0.72,
    color: ashlar,
    cheekColor: ashlarWarm,
    x: 0,
    y: 0.12,
    z: 2.02,
    seed: 518,
  });
  // Swept stone entrance apron & flanking stone cheek pedestals
  addShaded(stageGroups[1], new THREE.CylinderGeometry(0.68, 0.78, 0.1, 10), ashlar, {
    y: 0.17,
    z: 2.28,
    seed: 520,
  });
  for (const sx of [-0.66, 0.66]) {
    addBeveledBlock(stageGroups[1], 0.24, 0.56, 0.24, ashlar, sx, 0.44, 2.24, {
      bevel: 0.018,
      seed: 522,
    });
    addShaded(stageGroups[1], new THREE.IcosahedronGeometry(0.11, 0), verdigris, {
      x: sx,
      y: 0.78,
      z: 2.24,
      seed: 524,
    });
  }

  // --- STAGE 3 (2): Cream Ashlar Dwarf Masonry Walls & Molded Sill Coping ---
  // Octagonal rotunda dwarf wall segments (leaving front entrance bay open)
  const rotundaR = 1.24;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    // Skip front (+Z, i===0), East (i===2), West (i===6) for clean door & wing junctions
    if (i === 0 || i === 2 || i === 6) continue;
    const segW = 2 * rotundaR * Math.sin(Math.PI / 8) + 0.04;
    addBeveledBlock(
      stageGroups[2],
      segW,
      0.48,
      0.18,
      ashlar,
      Math.sin(a) * rotundaR,
      0.58,
      Math.cos(a) * rotundaR,
      { bevel: 0.016, ry: a, seed: 530 + i },
    );
    addBeveledBlock(
      stageGroups[2],
      segW + 0.05,
      0.08,
      0.24,
      ashlarWarm,
      Math.sin(a) * rotundaR,
      0.84,
      Math.cos(a) * rotundaR,
      { bevel: 0.012, ry: a, seed: 540 + i },
    );
  }
  // East & West side-wing ashlar dwarf walls
  for (const side of [-1, 1]) {
    const wx = side * 1.76;
    for (const dz of [-0.62, 0.62]) {
      addBeveledBlock(stageGroups[2], 1.24, 0.46, 0.16, ashlar, wx, 0.56, dz, {
        bevel: 0.014,
        seed: 548 + side,
      });
      addBeveledBlock(stageGroups[2], 1.28, 0.07, 0.21, ashlarWarm, wx, 0.81, dz, {
        bevel: 0.01,
        seed: 550 + side,
      });
    }
    addBeveledBlock(stageGroups[2], 0.16, 0.46, 1.36, ashlar, side * 2.38, 0.56, 0, {
      bevel: 0.014,
      seed: 552 + side,
    });
    addBeveledBlock(stageGroups[2], 0.21, 0.07, 1.4, ashlarWarm, side * 2.38, 0.81, 0, {
      bevel: 0.01,
      seed: 554 + side,
    });
  }

  // --- STAGE 4 (3): Interior Marble Rotunda Floor & Central Botanical Planter Curb ---
  addShaded(stageGroups[3], new THREE.CylinderGeometry(1.16, 1.18, 0.08, 8), ashlar, {
    y: 0.39,
    ry: Math.PI / 8,
    seed: 560,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.64, 0.68, 0.14, 8), ashlarDeep, {
    y: 0.46,
    ry: Math.PI / 8,
    seed: 562,
  });
  addShaded(stageGroups[3], new THREE.CylinderGeometry(0.56, 0.56, 0.16, 8), 0x4d3a2c, {
    y: 0.47,
    ry: Math.PI / 8,
    seed: 563,
  });
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[3], 1.08, 0.08, 1.08, ashlar, side * 1.74, 0.38, 0, {
      bevel: 0.01,
      seed: 566 + side,
    });
  }

  // --- STAGE 5 (4): Slender Verdigris Cast-Iron Rotunda Stanchions ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.sin(a) * (rotundaR + 0.02);
    const cz = Math.cos(a) * (rotundaR + 0.02);
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.044, 0.056, 1.44, 6), verdigris, {
      x: cx,
      y: 1.56,
      z: cz,
      roughness: 0.52,
      metalness: 0.4,
      seed: 570 + i,
    });
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.082, 0.052, 0.1, 6), verdigrisDeep, {
      x: cx,
      y: 2.24,
      z: cz,
      roughness: 0.5,
      metalness: 0.42,
      seed: 580 + i,
    });
  }

  // --- STAGE 6 (5): Cast-Iron Rotunda Transoms, Mullions & Front Portico Frame ---
  for (const my of [1.54, 2.28]) {
    addShaded(
      stageGroups[5],
      new THREE.TorusGeometry(rotundaR + 0.02, 0.042, 5, 8),
      verdigrisDeep,
      {
        y: my,
        rx: Math.PI / 2,
        rz: Math.PI / 8,
        roughness: 0.52,
        metalness: 0.4,
        seed: 590,
      },
    );
  }
  // Vertical glazing mullions at the midpoint of each glazed rotunda bay
  for (let i = 0; i < 8; i++) {
    if (i === 0 || i === 2 || i === 6) continue;
    const a = (i / 8) * Math.PI * 2;
    addMesh(
      stageGroups[5],
      new THREE.BoxGeometry(0.028, 1.4, 0.036),
      ironMat,
      Math.sin(a) * rotundaR,
      1.56,
      Math.cos(a) * rotundaR,
    ).rotation.y = a;
  }
  // Projecting Victorian entrance portico stanchions at +Z
  for (const px of [-0.52, 0.52]) {
    addShaded(stageGroups[5], new THREE.CylinderGeometry(0.045, 0.055, 1.44, 6), verdigris, {
      x: px,
      y: 1.16,
      z: 1.78,
      roughness: 0.5,
      metalness: 0.42,
      seed: 598,
    });
  }
  addBeveledBlock(stageGroups[5], 1.16, 0.1, 0.64, verdigrisDeep, 0, 1.9, 1.5, {
    bevel: 0.012,
    roughness: 0.5,
    metalness: 0.4,
    seed: 600,
  });

  // --- STAGE 7 (6): Translucent Faceted Ice-Glass Rotunda Wall Panes ---
  const rotundaSegW = 2 * rotundaR * Math.sin(Math.PI / 8) - 0.04;
  for (let i = 0; i < 8; i++) {
    if (i === 0 || i === 2 || i === 6) continue;
    const a = (i / 8) * Math.PI * 2;
    const pane = addMesh(
      stageGroups[6],
      new THREE.BoxGeometry(rotundaSegW, 1.38, 0.035),
      iceGlassMat,
      Math.sin(a) * (rotundaR - 0.01),
      1.56,
      Math.cos(a) * (rotundaR - 0.01),
      false,
      false,
    );
    pane.rotation.y = a;
  }
  // Glazed portico side transoms
  for (const px of [-0.52, 0.52]) {
    addMesh(
      stageGroups[6],
      new THREE.BoxGeometry(0.032, 1.18, 0.56),
      iceGlassMat,
      px,
      1.26,
      1.48,
      false,
      false,
    );
  }

  // --- STAGE 8 (7): East & West Wing Iron Stanchions & Ice-Glass Wall Panels ---
  for (const side of [-1, 1]) {
    const xCols = [side * 1.3, side * 1.66, side * 2.02, side * 2.38];
    xCols.forEach((cx, ci) => {
      for (const cz of [-0.62, 0.62]) {
        addShaded(stageGroups[7], new THREE.CylinderGeometry(0.034, 0.042, 0.94, 6), verdigris, {
          x: cx,
          y: 1.3,
          z: cz,
          roughness: 0.52,
          metalness: 0.4,
          seed: 610 + ci,
        });
      }
    });
    // Horizontal eaves rail beams along side wings
    for (const cz of [-0.62, 0.62]) {
      addBeveledBlock(stageGroups[7], 1.24, 0.075, 0.08, verdigrisDeep, side * 1.78, 1.76, cz, {
        bevel: 0.008,
        roughness: 0.5,
        metalness: 0.4,
        seed: 620 + side,
      });
      // Translucent faceted ice-glass side wall sheets
      addMesh(
        stageGroups[7],
        new THREE.BoxGeometry(1.18, 0.88, 0.032),
        iceGlassMat,
        side * 1.78,
        1.28,
        cz,
        false,
        false,
      );
    }
    // End wall translucent ice-glass panel + vertical mullion
    addMesh(
      stageGroups[7],
      new THREE.BoxGeometry(0.032, 0.88, 1.2),
      iceGlassMat,
      side * 2.38,
      1.28,
      0,
      false,
      false,
    );
    addMesh(stageGroups[7], new THREE.BoxGeometry(0.04, 0.9, 0.04), ironMat, side * 2.38, 1.28, 0);
  }

  // --- STAGE 9 (8): Curved Verdigris Cast-Iron Barrel-Vault Wing Ribs ---
  for (const side of [-1, 1]) {
    const ribXs = [side * 1.3, side * 1.66, side * 2.02, side * 2.38];
    ribXs.forEach((rx, ri) => {
      const archRib = new THREE.TorusGeometry(0.62, 0.034, 5, 10, Math.PI);
      archRib.rotateY(Math.PI / 2);
      addShaded(stageGroups[8], archRib, verdigris, {
        x: rx,
        y: 1.76,
        z: 0,
        roughness: 0.48,
        metalness: 0.42,
        seed: 630 + ri,
      });
    });
    // Longitudinal iron ridge purlin & side purlins
    addBeveledBlock(stageGroups[8], 1.26, 0.06, 0.06, verdigrisDeep, side * 1.78, 2.39, 0, {
      bevel: 0.008,
      seed: 638 + side,
    });
    for (const pz of [-0.42, 0.42]) {
      addBeveledBlock(stageGroups[8], 1.24, 0.038, 0.038, verdigris, side * 1.78, 2.2, pz, {
        bevel: 0.005,
        seed: 640 + side,
      });
    }
  }

  // --- STAGE 10 (9): Translucent Faceted Ice-Glass Barrel-Vault Side Wing Roofs ---
  for (const side of [-1, 1]) {
    const barrelGeo = new THREE.CylinderGeometry(0.61, 0.61, 1.22, 8, 1, false, 0, Math.PI);
    barrelGeo.rotateZ(Math.PI / 2);
    addMesh(stageGroups[9], barrelGeo, iceGlassMat, side * 1.78, 1.76, 0, false, false);
    // Delicate wrought-iron ornamental ridge cresting along barrel-vault spine
    for (let k = 0; k < 5; k++) {
      const kx = side * (1.36 + k * 0.22);
      addShaded(stageGroups[9], new THREE.OctahedronGeometry(0.044, 0), verdigrisDeep, {
        x: kx,
        y: 2.46,
        z: 0,
        seed: 650 + k,
      });
    }
  }

  // --- STAGE 11 (10): Arched Entrance Porch Canopy & Rotunda Gallery Cornice ---
  const porchVault = new THREE.CylinderGeometry(0.52, 0.52, 0.68, 8, 1, false, 0, Math.PI);
  porchVault.rotateZ(Math.PI / 2);
  porchVault.rotateY(Math.PI / 2);
  addMesh(stageGroups[10], porchVault, iceGlassMat, 0, 1.92, 1.5, false, false);
  const porchArch = new THREE.TorusGeometry(0.53, 0.036, 5, 10, Math.PI);
  addShaded(stageGroups[10], porchArch, verdigrisDeep, {
    x: 0,
    y: 1.92,
    z: 1.82,
    roughness: 0.48,
    metalness: 0.42,
    seed: 660,
  });
  // Double iron-and-glass entrance doors
  for (const dx of [-0.21, 0.21]) {
    addMesh(
      stageGroups[10],
      new THREE.BoxGeometry(0.36, 1.18, 0.04),
      iceGlassMat,
      dx,
      1.06,
      1.24,
      false,
      false,
    );
    addBeveledBlock(stageGroups[10], 0.38, 0.08, 0.06, verdigrisDeep, dx, 0.52, 1.25, {
      bevel: 0.008,
      seed: 662,
    });
  }
  // Projecting central rotunda octagonal eaves cornice
  addShaded(stageGroups[10], new THREE.CylinderGeometry(1.36, 1.28, 0.14, 8), verdigrisDeep, {
    y: 2.34,
    ry: Math.PI / 8,
    roughness: 0.5,
    metalness: 0.42,
    seed: 666,
  });

  // --- STAGE 12 (11): Upper Rotunda Clerestory Drum & Glass Transom Ring ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addShaded(stageGroups[11], new THREE.CylinderGeometry(0.032, 0.036, 0.44, 6), verdigris, {
      x: Math.sin(a) * 1.16,
      y: 2.6,
      z: Math.cos(a) * 1.16,
      roughness: 0.5,
      metalness: 0.4,
      seed: 670 + i,
    });
  }
  addMesh(
    stageGroups[11],
    new THREE.CylinderGeometry(1.13, 1.13, 0.42, 8, 1, true),
    iceGlassMat,
    0,
    2.6,
    0,
    false,
    false,
  ).rotation.y = Math.PI / 8;
  addShaded(stageGroups[11], new THREE.CylinderGeometry(1.24, 1.18, 0.11, 8), verdigrisDeep, {
    y: 2.84,
    ry: Math.PI / 8,
    roughness: 0.48,
    metalness: 0.42,
    seed: 682,
  });

  // --- STAGE 13 (12): Soaring Central Ribbed Octagonal Crystal Dome (addRibbedDome) ---
  const crystalDomeGroup = addRibbedDome(stageGroups[12], {
    x: 0,
    y: 2.88,
    z: 0,
    radius: 1.18,
    height: 1.32,
    style: 'hemisphere',
    domeColor: 0xbef0ec,
    ribColor: verdigris,
    drumColor: verdigrisDeep,
    drumHeight: 0,
    ribs: 8,
    segs: 8,
    finial: 'none',
    roughness: 0.48,
    metalness: 0.42,
    seed: 690,
  });
  // Swap the octagonal dome shell child to translucent faceted ice-glass while keeping ribs opaque cast-iron
  const domeShell = crystalDomeGroup.children[0];
  if (domeShell instanceof THREE.Mesh) {
    domeShell.material = iceGlassMat;
    domeShell.castShadow = false;
    domeShell.receiveShadow = false;
  }
  // Horizontal cast-iron purlin glazing ring halfway up the crystal dome
  addShaded(stageGroups[12], new THREE.TorusGeometry(0.92, 0.026, 5, 8), verdigrisDeep, {
    y: 3.54,
    rx: Math.PI / 2,
    roughness: 0.48,
    metalness: 0.42,
    seed: 698,
  });

  // --- STAGE 14 (13): Glazed End-Apse Bay Projections & Wing Gable Finials ---
  for (const side of [-1, 1]) {
    // Semi-octagonal glazed botanical end-bay extending each wing tip
    addShaded(stageGroups[13], new THREE.CylinderGeometry(0.42, 0.46, 0.46, 6), ashlar, {
      x: side * 2.48,
      y: 0.56,
      z: 0,
      seed: 702 + side,
    });
    addMesh(
      stageGroups[13],
      new THREE.CylinderGeometry(0.4, 0.4, 0.88, 6),
      iceGlassMat,
      side * 2.48,
      1.26,
      0,
      false,
      false,
    );
    addShaded(stageGroups[13], new THREE.ConeGeometry(0.44, 0.42, 6), verdigris, {
      x: side * 2.48,
      y: 1.9,
      z: 0,
      roughness: 0.5,
      metalness: 0.42,
      seed: 706 + side,
    });
    addMesh(stageGroups[13], new THREE.ConeGeometry(0.04, 0.24, 5), brassMat, side * 2.48, 2.22, 0);
  }

  // --- STAGE 15 (14): Ventilated Octagonal Cupola Lantern Crown ---
  addShaded(stageGroups[14], new THREE.CylinderGeometry(0.38, 0.44, 0.12, 8), verdigrisDeep, {
    y: 4.22,
    ry: Math.PI / 8,
    roughness: 0.48,
    metalness: 0.42,
    seed: 712,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addShaded(stageGroups[14], new THREE.CylinderGeometry(0.022, 0.024, 0.44, 5), verdigris, {
      x: Math.cos(a) * 0.32,
      y: 4.48,
      z: Math.sin(a) * 0.32,
      seed: 716 + i,
    });
  }
  addMesh(
    stageGroups[14],
    new THREE.CylinderGeometry(0.3, 0.3, 0.42, 8, 1, true),
    iceGlassMat,
    0,
    4.48,
    0,
    false,
    false,
  );
  // Scalloped verdigris cupola cap
  addShaded(stageGroups[14], new THREE.ConeGeometry(0.42, 0.42, 8), verdigris, {
    y: 4.9,
    ry: Math.PI / 8,
    roughness: 0.46,
    metalness: 0.44,
    seed: 726,
  });

  // --- STAGE 16 (15): Gilded Brass Weathervane & Portico Crest Finials ---
  addMesh(stageGroups[15], new THREE.CylinderGeometry(0.02, 0.03, 0.66, 6), brassMat, 0, 5.38, 0);
  addMesh(stageGroups[15], new THREE.OctahedronGeometry(0.068, 0), brassMat, 0, 5.18, 0);
  // Cardinal compass crossbars (fixed)
  addMesh(stageGroups[15], new THREE.BoxGeometry(0.38, 0.024, 0.024), brassMat, 0, 5.44, 0);
  addMesh(stageGroups[15], new THREE.BoxGeometry(0.024, 0.024, 0.38), brassMat, 0, 5.44, 0);
  // Pivoting brass weathervane arrow (animated smoothly in animate())
  const vanePivot = new THREE.Group();
  vanePivot.position.set(0, 5.62, 0);
  addMesh(vanePivot, new THREE.BoxGeometry(0.48, 0.028, 0.024), brassMat, 0, 0, 0);
  const arrowHead = addMesh(
    vanePivot,
    new THREE.ConeGeometry(0.062, 0.16, 4),
    brassMat,
    0.28,
    0,
    0,
  );
  arrowHead.rotation.z = -Math.PI / 2;
  addMesh(vanePivot, new THREE.BoxGeometry(0.14, 0.12, 0.022), brassMat, -0.24, 0.02, 0);
  stageGroups[15].add(vanePivot);
  // Decorative brass portico gable finial
  addMesh(stageGroups[15], new THREE.ConeGeometry(0.045, 0.26, 5), brassMat, 0, 2.58, 1.82);

  // =========================================================================
  // EMBELLISHMENT [0]: Landscape — Interior Towering Palms, Boxwood & Roses
  // =========================================================================
  // Towering interior palm tree visible through the translucent crystal dome!
  addPalmTree(embellishmentGroups[0], 0, 0.48, 0, {
    scale: 1.0,
    height: 2.38,
    lean: 0.14,
    rotY: 0.4,
    leafColor: 0x267d47,
    highlightColor: 0x43a862,
    fronds: 8,
    seed: 740,
  });
  // Lush secondary palms inside East & West glass barrel-vault wings
  addPalmTree(embellishmentGroups[0], -1.68, 0.42, 0, {
    scale: 0.66,
    height: 1.55,
    lean: 0.18,
    rotY: 1.5,
    leafColor: 0x2b854d,
    highlightColor: 0x4cb36b,
    fronds: 7,
    seed: 750,
  });
  addPalmTree(embellishmentGroups[0], 1.68, 0.42, 0, {
    scale: 0.66,
    height: 1.55,
    lean: 0.18,
    rotY: -1.5,
    leafColor: 0x2b854d,
    highlightColor: 0x4cb36b,
    fronds: 7,
    seed: 760,
  });

  // Manicured geometric Victorian boxwood hedges framing the front & rear parterre
  for (const [hx, hz, hw, hd, hSeed] of [
    [-1.74, 1.48, 1.12, 0.32, 770],
    [1.74, 1.48, 1.12, 0.32, 772],
    [-1.62, -1.56, 1.18, 0.32, 774],
    [1.62, -1.56, 1.18, 0.32, 776],
  ]) {
    addBeveledBlock(embellishmentGroups[0], hw, 0.28, hd, boxwood, hx, 0.26, hz, {
      bevel: 0.05,
      seed: hSeed,
    });
    // Topiary sculpted boxwood corner spheres
    addShaded(embellishmentGroups[0], new THREE.IcosahedronGeometry(0.18, 0), boxwoodBright, {
      x: hx + (hx < 0 ? hw * 0.48 : -hw * 0.48),
      y: 0.44,
      z: hz,
      seed: hSeed + 1,
    });
  }

  // Blooming Victorian rose beds tucked in front parterre beds
  for (const [rx, rz, rSeed] of [
    [-1.74, 1.88, 780],
    [1.74, 1.88, 786],
    [-1.24, 1.98, 792],
    [1.24, 1.98, 798],
  ]) {
    const bushGeo = displaceWatertight(new THREE.DodecahedronGeometry(0.22, 0), {
      ampX: 0.05,
      ampY: 0.04,
      ampZ: 0.05,
      seed: rSeed,
    });
    const bm = addShaded(embellishmentGroups[0], bushGeo, boxwood, {
      x: rx,
      y: 0.24,
      z: rz,
      seed: rSeed + 1,
    });
    bm.scale.y = 0.72;
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + rSeed * 0.2;
      addShaded(
        embellishmentGroups[0],
        new THREE.OctahedronGeometry(0.055, 0),
        b % 2 === 0 ? roseCrimson : roseBlush,
        {
          x: rx + Math.cos(a) * 0.14,
          y: 0.34 + (b % 2) * 0.04,
          z: rz + Math.sin(a) * 0.14,
          seed: rSeed + 3 + b,
        },
      );
    }
  }

  // =========================================================================
  // EMBELLISHMENT [1]: Atmospheric Light — Prismatic Sunbeams & Interior Lamps
  // =========================================================================
  const prismWarm = createVolumetricBeam({
    topRadius: 0.34,
    bottomRadius: 1.24,
    height: 3.1,
    radialSegs: 12,
    color: 0xfff0b0,
    opacity: 0.18,
  });
  const rayWarm = addMesh(
    embellishmentGroups[1],
    prismWarm.geometry,
    prismWarm.material,
    0.18,
    2.25,
    0.1,
    false,
    false,
  );
  rayWarm.rotation.z = -0.18;

  const prismAqua = createVolumetricBeam({
    topRadius: 0.22,
    bottomRadius: 0.96,
    height: 2.75,
    radialSegs: 10,
    color: 0x9cf7f2,
    opacity: 0.15,
  });
  const rayAqua = addMesh(
    embellishmentGroups[1],
    prismAqua.geometry,
    prismAqua.material,
    -0.22,
    2.15,
    0.18,
    false,
    false,
  );
  rayAqua.rotation.z = 0.2;

  const interiorLamps = [
    addGlowingLantern(embellishmentGroups[1], {
      x: 0,
      y: 2.86,
      z: 0.42,
      scale: 0.72,
      style: 'brass',
      color: 0xffd370,
      frameColor: verdigrisDeep,
      cordLength: 0.26,
      seed: 810,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: -1.78,
      y: 2.34,
      z: 0,
      scale: 0.62,
      style: 'brass',
      color: 0xffcf6a,
      frameColor: verdigrisDeep,
      cordLength: 0.22,
      seed: 815,
    }),
    addGlowingLantern(embellishmentGroups[1], {
      x: 1.78,
      y: 2.34,
      z: 0,
      scale: 0.62,
      style: 'brass',
      color: 0xffcf6a,
      frameColor: verdigrisDeep,
      cordLength: 0.22,
      seed: 820,
    }),
  ];

  // =========================================================================
  // EMBELLISHMENT [2]: Living Motion — Fluttering Pastel Butterflies & Pollen
  // =========================================================================
  const butterflyColors = [0xf7a8d0, 0xffd28a, 0x9ee6f7, 0xd4b5ff, 0xffb3c1, 0xb8f2c8];
  const butterflies: THREE.Group[] = [];
  const wingGeo = new THREE.BoxGeometry(0.11, 0.012, 0.085);
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const angle = (i / 6) * Math.PI * 2;
    const rad = 1.9 + (i % 3) * 0.45;
    const baseY = 1.45 + (i % 3) * 0.78;
    const wMat = matte(butterflyColors[i % butterflyColors.length], 0.72, 0.04);

    const leftW = new THREE.Group();
    addMesh(leftW, wingGeo, wMat, -0.06, 0, 0, false, false);
    const rightW = new THREE.Group();
    addMesh(rightW, wingGeo, wMat, 0.06, 0, 0, false, false);
    bg.add(leftW, rightW);
    bg.position.set(Math.cos(angle) * rad, baseY, Math.sin(angle) * rad);
    bg.userData = {
      leftW,
      rightW,
      angle,
      rad,
      baseY,
      phase: i * 1.15,
      speed: 0.42 + (i % 3) * 0.14,
    };
    embellishmentGroups[2].add(bg);
    butterflies.push(bg);
  }

  const pollen = addDriftingParticles(embellishmentGroups[2], {
    count: 18,
    kind: 'pollen',
    colors: [0xfff0a8, 0xcff7f2, 0xffd6e6],
    spread: 3.1,
    minY: 0.65,
    maxY: 4.5,
    size: 0.046,
    seed: 840,
  });

  // =========================================================================
  // EMBELLISHMENT [3]: Radiant Crown — Pastel Sunlit Mist & Golden Dew Sparkles
  // =========================================================================
  const cloudSpecs = [
    { x: -2.75, y: 4.2, z: -1.45, s: 0.74, col: 0xf7fcfb, seed: 850 },
    { x: 2.85, y: 3.95, z: -1.25, s: 0.68, col: 0xfef8f2, seed: 860 },
  ];
  const mistClouds = cloudSpecs.map((c) => {
    const cg = addSculptedCloud(embellishmentGroups[3], c.x, c.y, c.z, c.s, c.col, c.seed);
    cg.userData = { baseX: c.x, baseY: c.y };
    return cg;
  });
  const dewSparkles = addGoldenMotes(embellishmentGroups[3], 16, 0xffe896, 3.2, 1.4, 5.4);

  return {
    ...scaffold,
    animate: (elapsed, structuralStage, embellishmentTier) => {
      vanePivot.rotation.y = Math.sin(elapsed * 0.65) * 0.52 + elapsed * 0.08;

      interiorLamps.forEach((lamp, i) => {
        lamp.rotation.z = Math.sin(elapsed * 1.6 + i * 1.2) * 0.05;
      });

      (rayWarm.material as THREE.MeshBasicMaterial).opacity = 0.15 + Math.sin(elapsed * 1.4) * 0.04;
      (rayAqua.material as THREE.MeshBasicMaterial).opacity =
        0.12 + Math.cos(elapsed * 1.7) * 0.035;

      butterflies.forEach((b) => {
        const ud = b.userData as {
          leftW: THREE.Group;
          rightW: THREE.Group;
          angle: number;
          rad: number;
          baseY: number;
          phase: number;
          speed: number;
        };
        const a = ud.angle + elapsed * ud.speed;
        const r = ud.rad + Math.sin(elapsed * 1.3 + ud.phase) * 0.24;
        b.position.x = Math.cos(a) * r;
        b.position.z = Math.sin(a) * r;
        b.position.y = ud.baseY + Math.sin(elapsed * 2.4 + ud.phase) * 0.22;
        b.rotation.y = -a;
        const flap = Math.sin(elapsed * 10.5 + ud.phase) * 0.65;
        ud.leftW.rotation.z = -flap;
        ud.rightW.rotation.z = flap;
      });

      pollen.particles.forEach((p) => {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 + p.phase) * 0.22;
        p.mesh.position.y = p.baseY + Math.cos(elapsed * p.speed + p.phase) * 0.2;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * 0.72 + p.phase) * 0.22;
        p.mesh.rotation.y = elapsed * p.spinSpeed;
      });

      mistClouds.forEach((c, idx) => {
        const d = c.userData as { baseX: number; baseY: number };
        c.position.x = d.baseX + Math.sin(elapsed * 0.32 + idx * 2.0) * 0.24;
        c.position.y = d.baseY + Math.cos(elapsed * 0.44 + idx) * 0.08;
      });

      dewSparkles.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(elapsed * d.speed + d.phase) * 0.24;
        m.rotation.y = elapsed * 1.4 + d.phase;
      });

      if (embellishmentTier >= 2) {
        hearthLight.intensity = 1.22 + Math.sin(elapsed * 2.5) * 0.16;
      } else if (structuralStage >= 14) {
        hearthLight.intensity = 0.45 + Math.sin(elapsed * 1.9) * 0.05;
      } else if (structuralStage >= 8) {
        hearthLight.intensity = 0.24 + Math.sin(elapsed * 1.7) * 0.04;
      } else {
        hearthLight.intensity = 0;
      }
    },
  };
}
