import * as THREE from 'three';
import {
  addArchFacade,
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addBlueprintCylinder,
  addCarvedStairs,
  addDriftingParticles,
  addGabledRoof,
  addGlowingLantern,
  addMesh,
  addSculptedCloud,
  addSculptedPine,
  addShaded,
  addWindow,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { displaceWatertight, loftProfile } from '@/reboot/studio3d/sculptKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xcfe4f5,
  goldenBg: 0x3b486b,
  twilightBg: 0x1c2745,
  darkBg: 0x0e1629,
  sunColor: 0xffe4b8,
  hemiSky: 0xaad0f5,
  hemiGround: 0x3c4d66,
};

/**
 * Festival 06: Christmas Day — Alpine Timber Choir-Hall (Stille Nacht Chalet Chapel)
 * Snow-draped Nordic A-frame timber chapel with carved cedar bargeboards, glowing leaded
 * rose-window gable oculus, cranberry-and-gold wreath pediment, and snow-capped bell-cote spire.
 */
export function buildFestChristmasDay(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(ATMOSPHERE, {
    color: 0xffc96b,
    distance: 8.5,
    decay: 1.5,
    x: 0,
    y: 2.3,
    z: 0.65,
  });

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Palette
  const snowWhite = 0xf7fafc;
  const snowShadow = 0xdbe8f2;
  const spruceGreen = 0x1f6b48;
  const cedarTimber = 0x9e5b34;
  const darkTimber = 0x5c341d;
  const festiveGold = 0xf7c948;
  const cranberryRed = 0xc9383e;
  const alpineStone = 0x8994a0;
  const stoneDark = 0x626e7a;
  const plasterWarm = 0xf0e4d2;

  const goldMat = matte(festiveGold, 0.36, 0.56);
  const redMat = matte(cranberryRed, 0.58, 0.14);
  const warmGlowMat = emissiveGlow(0xffd275, 1.35);
  const roseGlowMat = emissiveGlow(0xff9b6a, 1.4);

  // ---------- ISLAND: Crisp snow-draped pine-ridge island ----------
  buildSculptedIsland(islandGroup, {
    topColor: snowWhite,
    rimColor: snowShadow,
    rockColor: 0x5d6d7e,
    deepRockColor: 0x404d5c,
    radius: 3.35,
    depth: 1.72,
    sides: 11,
    cragginess: 0.22,
    seed: 601,
  });

  // Soft sculpted snowdrifts hugging the ridge rim
  const snowDrifts: [number, number, number, number, number][] = [
    [-2.1, 0.14, 1.25, 0.72, 0.24],
    [2.15, 0.14, 1.1, 0.68, 0.22],
    [-1.95, 0.14, -1.55, 0.78, 0.26],
    [2.0, 0.14, -1.45, 0.74, 0.24],
    [0.0, 0.14, -2.35, 0.86, 0.22],
  ];
  snowDrifts.forEach(([dx, dy, dz, dr, dh], i) => {
    const geo = displaceWatertight(new THREE.IcosahedronGeometry(dr, 1), {
      ampX: dr * 0.14,
      ampY: dh * 0.22,
      ampZ: dr * 0.14,
      seed: 605 + i,
    });
    const m = addShaded(islandGroup, geo, snowWhite, {
      x: dx,
      y: dy,
      z: dz,
      jitter: 0.018,
      aoBottom: 0.06,
      topLift: 0.05,
      seed: 615 + i,
    });
    m.scale.y = dh / dr;
  });

  // ---------- BLUEPRINT: Alpine A-frame chapel wireframe ----------
  const bpColor = 0x7cb3eb;
  addBlueprintBox(blueprintGroup, 2.7, 0.45, 3.2, 0, 0.36, -0.1, bpColor);
  addBlueprintBox(blueprintGroup, 2.35, 1.35, 2.7, 0, 1.26, -0.15, bpColor);
  addBlueprintBox(blueprintGroup, 1.25, 1.1, 0.85, 0, 1.14, 1.55, bpColor);
  addBlueprintCone(blueprintGroup, 1.85, 2.55, 4, 0, 3.2, -0.15, bpColor, Math.PI / 4);
  addBlueprintCylinder(blueprintGroup, 0.24, 0.28, 0.85, 6, 0, 4.65, 0.42, bpColor);
  addBlueprintCone(blueprintGroup, 0.34, 0.95, 6, 0, 5.55, 0.42, bpColor);

  // ---------- STAGES 0..3: Foundation, Stairs, Buttresses, Timber Sill ----------

  // Stage 0: Stepped alpine dressed-stone foundation plinth
  addBeveledBlock(stageGroups[0], 3.05, 0.22, 3.65, stoneDark, 0, 0.23, 0.02, {
    bevel: 0.03,
    seed: 620,
  });
  addBeveledBlock(stageGroups[0], 2.75, 0.24, 3.35, alpineStone, 0, 0.44, -0.04, {
    bevel: 0.026,
    seed: 621,
  });
  // Snow-frosted stone ledge trim
  addBeveledBlock(stageGroups[0], 2.82, 0.06, 3.42, snowWhite, 0, 0.57, -0.04, {
    bevel: 0.014,
    seed: 622,
  });

  // Stage 1: Front carved stone entrance stair flight & snowy threshold landing
  addCarvedStairs(stageGroups[1], {
    steps: 4,
    width: 1.18,
    totalHeight: 0.46,
    totalDepth: 0.88,
    color: alpineStone,
    cheekColor: stoneDark,
    x: 0,
    y: 0.12,
    z: 2.1,
    hasCheeks: true,
    seed: 625,
  });
  addBeveledBlock(stageGroups[1], 1.48, 0.08, 0.72, snowShadow, 0, 0.56, 1.45, {
    bevel: 0.014,
    seed: 628,
  });

  // Stage 2: Side stone choir buttresses & rear polygonal apse footing
  for (const sx of [-1.42, 1.42]) {
    for (const sz of [-1.05, 0.0, 0.95]) {
      addBeveledBlock(stageGroups[2], 0.28, 0.56, 0.32, stoneDark, sx, 0.4, sz, {
        bevel: 0.02,
        seed: 630 + Math.round(sz * 10),
      });
      addBeveledBlock(stageGroups[2], 0.3, 0.07, 0.34, snowWhite, sx, 0.7, sz, {
        bevel: 0.012,
        seed: 634 + Math.round(sz * 10),
      });
    }
  }
  addShaded(stageGroups[2], new THREE.CylinderGeometry(0.95, 1.04, 0.48, 6), alpineStone, {
    y: 0.36,
    z: -1.68,
    seed: 639,
  });

  // Stage 3: Heavy carved cedar timber sill beams & corner log-joinery framing
  addBeveledBlock(stageGroups[3], 2.52, 0.14, 2.95, darkTimber, 0, 0.65, -0.18, {
    bevel: 0.018,
    seed: 640,
  });
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.52, 1.18]) {
      addBeveledBlock(stageGroups[3], 0.2, 1.38, 0.2, cedarTimber, sx, 1.36, sz, {
        bevel: 0.02,
        seed: 642 + Math.round((sx + sz) * 5),
      });
    }
  }

  // ---------- STAGES 4..7: Walls, Evergreen Porch, Windows, Timber Buttresses ----------

  // Stage 4: Main chapel lower timber-and-plaster nave walls + rear hexagonal apse chamber
  addBeveledBlock(stageGroups[4], 2.34, 1.24, 2.66, plasterWarm, 0, 1.32, -0.18, {
    bevel: 0.02,
    seed: 646,
  });
  // Exposed horizontal cedar log bandings on side walls
  for (const hy of [0.88, 1.34, 1.8]) {
    addBeveledBlock(stageGroups[4], 2.42, 0.08, 2.74, cedarTimber, 0, hy, -0.18, {
      bevel: 0.01,
      seed: 648 + Math.round(hy * 10),
    });
  }
  addShaded(stageGroups[4], new THREE.CylinderGeometry(0.84, 0.86, 1.18, 6), plasterWarm, {
    y: 1.19,
    z: -1.68,
    seed: 652,
  });

  // Stage 5: Arched evergreen timber entrance porch
  addArchFacade(stageGroups[5], {
    x: 0,
    y: 0.6,
    z: 1.62,
    width: 1.44,
    height: 1.28,
    depth: 0.24,
    archWidth: 0.92,
    archHeight: 1.02,
    style: 'pointed',
    color: spruceGreen,
    archivoltColor: cedarTimber,
    keystoneColor: festiveGold,
    seed: 655,
  });
  for (const sx of [-0.66, 0.66]) {
    addBeveledBlock(stageGroups[5], 0.14, 1.26, 0.56, darkTimber, sx, 1.23, 1.34, {
      bevel: 0.014,
      seed: 657 + sx,
    });
  }

  // Stage 6: Glowing lancet nave windows + heavy cedar double chapel doors with brass hinges
  for (const sx of [-1.2, 1.2]) {
    const rotY = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    for (const wz of [-0.92, -0.18, 0.56]) {
      addWindow(stageGroups[6], {
        x: sx,
        y: 1.32,
        z: wz,
        w: 0.36,
        h: 0.62,
        rotY,
        glowColor: 0xffcf6e,
        frameColor: darkTimber,
        mullions: true,
      });
    }
  }
  // Double chapel doors tucked inside porch
  addBeveledBlock(stageGroups[6], 0.78, 0.96, 0.12, darkTimber, 0, 1.08, 1.17, {
    bevel: 0.012,
    seed: 660,
  });
  addBeveledBlock(stageGroups[6], 0.04, 0.96, 0.14, cedarTimber, 0, 1.08, 1.19, {
    bevel: 0.005,
    seed: 661,
  });
  for (const hy of [0.85, 1.28]) {
    for (const sx of [-0.22, 0.22]) {
      addMesh(
        stageGroups[6],
        new THREE.BoxGeometry(0.24, 0.032, 0.03),
        goldMat,
        sx,
        hy,
        1.24,
        false,
        false,
      );
    }
  }

  // Stage 7: Exterior cedar timber buttress ribs & cantilevered snow-capped chalet window sills
  for (const sx of [-1.32, 1.32]) {
    for (const bz of [-1.25, -0.55, 0.18, 0.9]) {
      addBeveledBlock(stageGroups[7], 0.14, 1.34, 0.14, cedarTimber, sx, 1.32, bz, {
        bevel: 0.014,
        seed: 664 + Math.round(bz * 10),
      });
    }
    // Diagonal chalet knee braces under upper eaves
    for (const bz of [-0.92, 0.56]) {
      addBeveledBlock(stageGroups[7], 0.09, 0.44, 0.09, darkTimber, sx * 1.06, 1.84, bz, {
        bevel: 0.008,
        rz: sx > 0 ? -0.52 : 0.52,
        seed: 669 + Math.round(bz * 10),
      });
    }
  }

  // ---------- STAGES 8..11: Steep Gable Walls, Rose Window, Wreath Pediment, Porch Roof ----------

  // Stage 8: Steep triangular Nordic gable walls & cantilevered choir gallery balcony
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.18, 0);
  gableShape.lineTo(1.18, 0);
  gableShape.lineTo(0, 2.38);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 2.62, bevelEnabled: false });
  gableGeo.translate(0, 1.94, -1.49);
  addShaded(stageGroups[8], gableGeo, cedarTimber, { jitter: 0.03, aoBottom: 0.1, seed: 672 });

  // Vertical carved timber battens on front gable
  for (const bx of [-0.72, -0.36, 0.36, 0.72]) {
    const bh = 2.38 * (1 - Math.abs(bx) / 1.18) - 0.16;
    if (bh > 0.2) {
      addBeveledBlock(stageGroups[8], 0.06, bh, 0.06, darkTimber, bx, 1.94 + bh * 0.5, 1.15, {
        bevel: 0.008,
        seed: 674 + Math.round(bx * 10),
      });
    }
  }
  // Small timber choir balcony above porch
  addBalustrade(stageGroups[8], {
    length: 1.36,
    height: 0.28,
    color: cedarTimber,
    trimColor: darkTimber,
    x: 0,
    y: 1.9,
    z: 1.48,
    posts: 6,
    seed: 678,
  });

  // Stage 9: Glowing leaded rose-window gable oculus (front & rear)
  const roseGroup = new THREE.Group();
  roseGroup.position.set(0, 2.86, 1.16);
  // Carved cedar circular surround
  const ringGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.12, 12);
  ringGeo.rotateX(Math.PI / 2);
  addShaded(roseGroup, ringGeo, darkTimber, { seed: 680 });
  // Glowing golden-rose stained glass disc
  const glassGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.07, 12);
  glassGeo.rotateX(Math.PI / 2);
  addMesh(roseGroup, glassGeo, warmGlowMat, 0, 0, 0.03, false, false);
  // Inner cranberry-rose glowing petals & 8 gilded radial leaded mullions
  const coreGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.085, 8);
  coreGeo.rotateX(Math.PI / 2);
  addMesh(roseGroup, coreGeo, roseGlowMat, 0, 0, 0.045, false, false);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(
      roseGroup,
      new THREE.BoxGeometry(0.03, 0.72, 0.045),
      goldMat,
      0,
      0,
      0.065,
      false,
      false,
    ).rotation.z = a;
  }
  stageGroups[9].add(roseGroup);

  // Rear gable warm oculus window
  const rearOculus = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10);
  rearOculus.rotateX(Math.PI / 2);
  addMesh(stageGroups[9], rearOculus, warmGlowMat, 0, 2.75, -1.5, false, false);

  // Stage 10: Festive cranberry-and-gold evergreen wreath pediment above porch
  const wreathG = new THREE.Group();
  wreathG.position.set(0, 2.16, 1.76);
  const wreathSegs = 10;
  for (let i = 0; i < wreathSegs; i++) {
    const a = (i / wreathSegs) * Math.PI * 2;
    addShaded(wreathG, new THREE.DodecahedronGeometry(0.085, 0), spruceGreen, {
      x: Math.cos(a) * 0.24,
      y: Math.sin(a) * 0.24,
      z: 0,
      jitter: 0.04,
      seed: 685 + i,
    });
    if (i % 2 === 0) {
      addMesh(
        wreathG,
        new THREE.OctahedronGeometry(0.042, 0),
        i % 4 === 0 ? redMat : goldMat,
        Math.cos(a) * 0.24,
        Math.sin(a) * 0.24,
        0.075,
        false,
        false,
      );
    }
  }
  // Cranberry bow ribbons trailing below wreath
  for (const side of [-1, 1]) {
    addBeveledBlock(wreathG, 0.08, 0.2, 0.04, cranberryRed, side * 0.08, -0.26, 0.05, {
      bevel: 0.008,
      rz: side * 0.28,
      seed: 696 + side,
    });
  }
  stageGroups[10].add(wreathG);

  // Stage 11: Steeply pitched porch gable roof + rear hexagonal apse snow roof
  addGabledRoof(stageGroups[11], {
    x: 0,
    y: 1.88,
    z: 1.44,
    width: 1.56,
    depth: 0.78,
    height: 0.74,
    roofColor: snowWhite,
    bargeColor: cedarTimber,
    wallFillColor: spruceGreen,
    seed: 700,
  });
  // Rear apse 6-sided snow roof cap
  addShaded(stageGroups[11], new THREE.ConeGeometry(1.02, 0.85, 6), snowWhite, {
    y: 2.18,
    z: -1.68,
    jitter: 0.02,
    seed: 705,
  });

  // ---------- STAGES 12..15: Ultra-Steep Nordic A-Frame Roof, Snow Blanket, Bell-Cote & Star ----------

  // Stage 12: Ultra-steep Nordic A-frame main timber roof deck & carved cedar bargeboards
  const overW = 1.56;
  const roofH = 2.62;
  const roofDepth = 3.12;
  const slopeLen = Math.hypot(overW, roofH);
  const slopeAngle = Math.atan2(roofH, overW);
  const roofBaseY = 1.84;

  for (const side of [-1, 1]) {
    // Structural dark-cedar roof deck slab
    addBeveledBlock(
      stageGroups[12],
      slopeLen,
      0.11,
      roofDepth,
      darkTimber,
      side * (overW * 0.49),
      roofBaseY + roofH * 0.49,
      -0.18,
      { bevel: 0.015, rz: side * -slopeAngle, seed: 710 + side },
    );
    // Front & rear carved cedar scissor bargeboards extending proudly past the ridge
    for (const bz of [1.38, -1.74]) {
      addBeveledBlock(
        stageGroups[12],
        slopeLen + 0.24,
        0.11,
        0.075,
        cedarTimber,
        side * (overW * 0.47),
        roofBaseY + roofH * 0.52,
        bz,
        { bevel: 0.014, rz: side * -slopeAngle, seed: 714 + side },
      );
    }
  }
  // Carved cedar ridge beam
  addBeveledBlock(
    stageGroups[12],
    0.16,
    0.18,
    roofDepth + 0.22,
    cedarTimber,
    0,
    roofBaseY + roofH + 0.04,
    -0.18,
    {
      bevel: 0.02,
      seed: 718,
    },
  );

  // Stage 13: Thick sculpted snow-laden A-frame roof blankets & faceted icicle eaves
  for (const side of [-1, 1]) {
    const snowGeo = createSnowSlopeGeo(slopeLen * 1.03, 0.14, roofDepth + 0.12, 720 + side);
    addShaded(stageGroups[13], snowGeo, snowWhite, {
      x: side * (overW * 0.51),
      y: roofBaseY + roofH * 0.52 + 0.05,
      z: -0.18,
      rz: side * -slopeAngle,
      jitter: 0.018,
      aoBottom: 0.06,
      topLift: 0.06,
      seed: 722 + side,
    });
    // Row of low-poly crystal icicles hanging beneath lower snow eaves
    for (let ic = 0; ic < 6; ic++) {
      const iz = -1.45 + (ic / 5) * 2.55;
      const ih = 0.18 + (ic % 3) * 0.07;
      addShaded(stageGroups[13], new THREE.ConeGeometry(0.032, ih, 4), 0xd8f0ff, {
        x: side * (overW + 0.02),
        y: roofBaseY - ih * 0.35,
        z: iz,
        rx: Math.PI,
        roughness: 0.28,
        metalness: 0.12,
        seed: 726 + ic,
      });
    }
  }
  // Thick snow saddle cap along ridge peak
  addBeveledBlock(
    stageGroups[13],
    0.26,
    0.14,
    roofDepth + 0.16,
    snowWhite,
    0,
    roofBaseY + roofH + 0.13,
    -0.18,
    {
      bevel: 0.04,
      seed: 734,
    },
  );

  // Stage 14: Slender miniature timber bell-cote turret straddling the front ridge + golden alpine bell
  const coteX = 0;
  const coteZ = 0.38;
  const coteY = roofBaseY + roofH + 0.08;
  // Hexagonal base saddle collar
  addBeveledBlock(stageGroups[14], 0.62, 0.32, 0.62, cedarTimber, coteX, coteY, coteZ, {
    bevel: 0.02,
    seed: 736,
  });
  // 4 slender corner bell-cote posts
  for (const [px, pz] of [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ]) {
    addBeveledBlock(
      stageGroups[14],
      0.075,
      0.68,
      0.075,
      darkTimber,
      coteX + px,
      coteY + 0.48,
      coteZ + pz,
      {
        bevel: 0.008,
        seed: 738,
      },
    );
  }
  // Hanging golden alpine choir bell inside bell-cote
  const bellGroup = new THREE.Group();
  bellGroup.position.set(coteX, coteY + 0.72, coteZ);
  const bellGeo = loftProfile(
    [
      { y: -0.28, rx: 0.14, rz: 0.14 },
      { y: -0.18, rx: 0.105, rz: 0.105 },
      { y: -0.04, rx: 0.08, rz: 0.08 },
      { y: 0, rx: 0.04, rz: 0.04 },
    ],
    8,
  );
  addShaded(bellGroup, bellGeo, festiveGold, { roughness: 0.32, metalness: 0.62, seed: 742 });
  stageGroups[14].add(bellGroup);

  // Stage 15: Snow-capped miniature bell-cote spire + gleaming golden star finial
  addBeveledBlock(stageGroups[15], 0.7, 0.08, 0.7, darkTimber, coteX, coteY + 0.84, coteZ, {
    bevel: 0.012,
    seed: 744,
  });
  addShaded(stageGroups[15], new THREE.ConeGeometry(0.42, 0.96, 6), snowWhite, {
    x: coteX,
    y: coteY + 1.34,
    z: coteZ,
    jitter: 0.02,
    seed: 745,
  });
  // Gilded slender finial shaft + 3D Bethlehem star atop spire
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.018, 0.026, 0.34, 6), festiveGold, {
    x: coteX,
    y: coteY + 1.94,
    z: coteZ,
    roughness: 0.3,
    metalness: 0.65,
    seed: 746,
  });
  const finialStar = new THREE.Group();
  finialStar.position.set(coteX, coteY + 2.16, coteZ);
  const starV = addMesh(
    finialStar,
    new THREE.OctahedronGeometry(0.14, 0),
    warmGlowMat,
    0,
    0,
    0,
    false,
    false,
  );
  starV.scale.set(0.45, 1.45, 0.45);
  const starH = addMesh(
    finialStar,
    new THREE.OctahedronGeometry(0.14, 0),
    warmGlowMat,
    0,
    0,
    0,
    false,
    false,
  );
  starH.scale.set(1.45, 0.45, 0.45);
  stageGroups[15].add(finialStar);

  // ---------- EMBELLISHMENT [0]: Decorated Snow-Dusted Spruce Trees & Timber Fence ----------
  const spruceSpecs: [number, number, number, number][] = [
    [-2.25, 0.12, 0.95, 0.92],
    [2.28, 0.12, 0.85, 0.86],
    [-2.15, 0.12, -1.2, 0.98],
    [2.18, 0.12, -1.35, 0.9],
    [-1.4, 0.12, -2.3, 0.76],
  ];
  const ornamentOrbs: THREE.Mesh[] = [];
  const ornamentGeo = new THREE.OctahedronGeometry(0.055, 0);
  const ornamentGoldGlow = emissiveGlow(festiveGold, 1.25);
  const ornamentRedGlow = emissiveGlow(cranberryRed, 1.15);

  spruceSpecs.forEach(([tx, ty, tz, sc], idx) => {
    addSculptedPine(embellishmentGroups[0], tx, ty, tz, sc, spruceGreen, 750 + idx * 10);
    // Crisp snow crown dusting atop each spruce
    addShaded(embellishmentGroups[0], new THREE.ConeGeometry(0.24 * sc, 0.36 * sc, 7), snowWhite, {
      x: tx,
      y: ty + 1.62 * sc,
      z: tz,
      jitter: 0.02,
      seed: 755 + idx,
    });
    // Warm golden & cranberry ornaments nestled around the spruce tiers
    for (let o = 0; o < 4; o++) {
      const a = (o / 4) * Math.PI * 2 + idx * 0.7;
      const rr = (0.34 - (o % 2) * 0.08) * sc;
      const oy = ty + (0.68 + o * 0.24) * sc;
      const orb = addMesh(
        embellishmentGroups[0],
        ornamentGeo,
        o % 2 === 0 ? ornamentGoldGlow : ornamentRedGlow,
        tx + Math.cos(a) * rr,
        oy,
        tz + Math.sin(a) * rr,
        false,
        false,
      );
      orb.userData = { phase: idx * 1.4 + o * 0.9 };
      ornamentOrbs.push(orb);
    }
  });

  // Snow-covered rustic alpine split-rail timber fence flanking the front approach
  for (const side of [-1, 1]) {
    const fx = side * 1.65;
    addBalustrade(embellishmentGroups[0], {
      length: 1.35,
      height: 0.34,
      color: cedarTimber,
      trimColor: snowWhite,
      x: fx,
      y: 0.12,
      z: 2.15,
      rotY: side * -0.26,
      posts: 4,
      seed: 780 + side,
    });
  }

  // ---------- EMBELLISHMENT [1]: Rose-Window Golden-Rose Beams & Porch Lanterns ----------
  const roseBeam = createVolumetricBeam({
    topRadius: 0.28,
    bottomRadius: 0.92,
    height: 2.3,
    color: 0xffc670,
    opacity: 0.24,
  });
  const roseBeamMesh = addMesh(
    embellishmentGroups[1],
    roseBeam.geometry,
    roseBeam.material,
    0,
    2.62,
    2.18,
    false,
    false,
  );
  roseBeamMesh.rotation.x = Math.PI * 0.42;

  const spireBeam = createVolumetricBeam({
    topRadius: 0.14,
    bottomRadius: 0.62,
    height: 1.55,
    color: 0xffe4a0,
    opacity: 0.18,
  });
  const spireBeamMesh = addMesh(
    embellishmentGroups[1],
    spireBeam.geometry,
    spireBeam.material,
    coteX,
    coteY + 2.35,
    coteZ,
    false,
    false,
  );
  spireBeamMesh.rotation.x = Math.PI;

  const porchLanterns: THREE.Group[] = [];
  for (const sx of [-0.62, 0.62]) {
    porchLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: sx,
        y: 1.82,
        z: 1.72,
        scale: 0.68,
        style: 'brass',
        color: 0xffcf6e,
        frameColor: darkTimber,
        cordLength: 0.12,
        seed: 790 + sx,
      }),
    );
  }

  // ---------- EMBELLISHMENT [2]: Gently Falling Snowflakes & Twinkling Garland Orbs ----------
  const snowParticles = addDriftingParticles(embellishmentGroups[2], {
    count: 26,
    kind: 'snowflake',
    colors: [0xffffff, 0xe4f2ff, 0xcce4ff],
    spread: 3.3,
    minY: 0.45,
    maxY: 5.8,
    size: 0.068,
    seed: 800,
  });

  // Softly twinkling golden garland orbs draping along the front porch & nave eaves
  const garlandOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const u = i / 9 - 0.5;
    const gx = u * 1.44;
    const gy = 1.9 + Math.abs(u) * 0.14 - 0.08 * Math.cos(u * Math.PI);
    const orb = addMesh(
      embellishmentGroups[2],
      new THREE.OctahedronGeometry(0.042, 0),
      i % 2 === 0 ? ornamentGoldGlow : roseGlowMat,
      gx,
      gy,
      1.84,
      false,
      false,
    );
    orb.userData = { phase: i * 0.85 };
    garlandOrbs.push(orb);
  }

  // ---------- EMBELLISHMENT [3]: Luminous Winter Star & Drifting Winter Frost Clouds ----------
  const skyStar = new THREE.Group();
  skyStar.position.set(1.55, 5.75, -1.25);
  const skyStarMat = emissiveGlow(0xfff0b0, 1.5);
  const sA = addMesh(
    skyStar,
    new THREE.OctahedronGeometry(0.28, 0),
    skyStarMat,
    0,
    0,
    0,
    false,
    false,
  );
  sA.scale.set(0.38, 1.55, 0.38);
  const sB = addMesh(
    skyStar,
    new THREE.OctahedronGeometry(0.28, 0),
    skyStarMat,
    0,
    0,
    0,
    false,
    false,
  );
  sB.scale.set(1.55, 0.38, 0.38);
  const sC = addMesh(
    skyStar,
    new THREE.OctahedronGeometry(0.22, 0),
    skyStarMat,
    0,
    0,
    0,
    false,
    false,
  );
  sC.rotation.set(Math.PI / 4, Math.PI / 4, Math.PI / 4);
  addMesh(
    skyStar,
    new THREE.IcosahedronGeometry(0.55, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffe89e,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  embellishmentGroups[3].add(skyStar);

  const frostClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 5.1, -1.6, 0.88, 0xeaf4fc, 810),
    addSculptedCloud(embellishmentGroups[3], 2.25, 4.75, 1.15, 0.72, 0xe2effa, 815),
    addSculptedCloud(embellishmentGroups[3], -0.45, 5.55, -2.2, 0.76, 0xf2f8ff, 820),
  ];

  // ---------- ANIMATION LOOP ----------
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    // Hearth light invariant: 0 when structuralStage < 8 && embellishmentTier < 2; smoothly in (0, 1.8] when lit
    if (structuralStage < 8 && embellishmentTier < 2) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
      const embBoost = embellishmentTier >= 2 ? 0.32 + (embellishmentTier - 2) * 0.14 : 0;
      const base = Math.max(0.35, 0.55 + stageFactor * 0.58 + embBoost);
      hearthLight.intensity = Math.min(1.75, Math.max(0.15, base + Math.sin(elapsed * 2.2) * 0.07));
    }

    // Gentle alpine bell sway
    bellGroup.rotation.z = Math.sin(elapsed * 1.45) * 0.11;

    // Porch lantern pendulum sway
    porchLanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 1.6 + i * 1.9) * 0.07;
      l.rotation.x = Math.cos(elapsed * 1.2 + i * 1.3) * 0.04;
    });

    // Gently falling snowflakes wrapping cleanly from maxY -> minY
    const minY = 0.45;
    const spanY = 5.35;
    for (const p of snowParticles.particles) {
      const fall = (elapsed * p.speed * 0.52 + p.phase) % spanY;
      const ny = minY + spanY - fall;
      p.mesh.position.set(
        p.baseX + Math.sin(elapsed * 0.8 + p.phase) * 0.24,
        ny,
        p.baseZ + Math.cos(elapsed * 0.7 + p.phase) * 0.22,
      );
      p.mesh.rotation.y = elapsed * p.spinSpeed;
    }

    // Twinkling garland & spruce ornament orbs
    for (const orb of [...garlandOrbs, ...ornamentOrbs]) {
      const phase = (orb.userData.phase as number | undefined) ?? 0;
      const s = 0.84 + 0.24 * Math.sin(elapsed * 2.8 + phase);
      orb.scale.setScalar(s);
    }

    // Luminous winter star pulse & gentle spin
    skyStar.rotation.y = elapsed * 0.35;
    const starScale = 0.94 + 0.1 * Math.sin(elapsed * 2.0);
    skyStar.scale.setScalar(starScale);

    // Subtle volumetric rose-beam breathing
    roseBeam.material.opacity = 0.2 + 0.05 * Math.sin(elapsed * 1.7);
    spireBeam.material.opacity = 0.15 + 0.04 * Math.cos(elapsed * 1.4);

    // Gentle cloud drift
    frostClouds.forEach((c, i) => {
      c.position.x += Math.sin(elapsed * 0.25 + i * 2.1) * 0.0008;
      c.position.y += Math.cos(elapsed * 0.45 + i * 1.7) * 0.0005;
    });
  };

  return {
    ...scaffold,
    animate,
  };
}

function createSnowSlopeGeo(w: number, h: number, d: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 5, 1, 5);
  return displaceWatertight(geo, {
    ampY: 0.032,
    ampX: 0.015,
    ampZ: 0.015,
    seed,
  });
}
