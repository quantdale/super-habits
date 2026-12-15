import * as THREE from 'three';
import {
  addBalustrade,
  addBeveledBlock,
  addBlueprintBox,
  addBlueprintCone,
  addCarvedStairs,
  addDriftingParticles,
  addFireworkBurst,
  addGlowingLantern,
  addMesh,
  addPagodaRoof,
  addSakuraTree,
  addSculptedCloud,
  addShaded,
  buildSculptedIsland,
  createMonumentScaffold,
  createVolumetricBeam,
  emissiveGlow,
  matte,
  type BuiltMonumentScene,
  type MonumentAtmosphere,
} from '@/reboot/components/monument3d/archKit';
import { loftProfile } from '@/reboot/studio3d/sculptKit';

const ATMOSPHERE: MonumentAtmosphere = {
  dayBg: 0xf2dfd0,
  goldenBg: 0x5c262c,
  twilightBg: 0x2d1828,
  darkBg: 0x160d1a,
  sunColor: 0xffd584,
  hemiSky: 0xffc699,
  hemiGround: 0x4d2824,
};

/**
 * Festival 08: Lunar New Year — Imperial Vermilion Paifang (Spring Festival Courtyard Gate)
 * Carved white-marble stepped ceremonial courtyard, guardian stone lion plinths, monumental
 * triple-bay vermilion-lacquer Chinese paifang archway, layered emerald-and-gold dougong brackets,
 * sweeping imperial glazed-gold double eaves, calligraphic gold plaque, and ridge chiwen finials.
 */
export function buildFestLunarNewYear(): BuiltMonumentScene {
  const scaffold = createMonumentScaffold(ATMOSPHERE, {
    color: 0xff8a3d,
    distance: 9.0,
    decay: 1.45,
    x: 0,
    y: 2.35,
    z: 0.2,
  });

  const { islandGroup, blueprintGroup, stageGroups, embellishmentGroups, hearthLight } = scaffold;

  // Palette
  const vermilion = 0xd62828;
  const deepLacquer = 0x871616;
  const imperialGold = 0xf4b942;
  const emeraldDougong = 0x2a9d8f;
  const jadeDark = 0x1b6e64;
  const whiteMarble = 0xf6f1e7;
  const marbleTrim = 0xe0d6c3;
  const timberDark = 0x3f241c;

  const goldMat = matte(imperialGold, 0.34, 0.58);
  const goldGlowMat = emissiveGlow(0xffd25e, 1.3);
  const crimsonGlowMat = emissiveGlow(0xff4a36, 1.25);

  // ---------- ISLAND: Ceremonial Courtyard Island ----------
  buildSculptedIsland(islandGroup, {
    topColor: 0xe6dccb,
    rimColor: 0xc2b39c,
    rockColor: 0x6b645c,
    deepRockColor: 0x4c4741,
    radius: 3.4,
    depth: 1.7,
    sides: 11,
    cragginess: 0.19,
    seed: 801,
  });

  // Warm terracotta courtyard stone walkway inlay leading to the gate
  addBeveledBlock(islandGroup, 1.75, 0.04, 5.1, 0xc7664e, 0, 0.14, 0, {
    bevel: 0.008,
    seed: 803,
  });

  // ---------- BLUEPRINT: Monumental Triple-Bay Paifang Archway Wireframe ----------
  const bpColor = 0xf4b942;
  addBlueprintBox(blueprintGroup, 4.9, 0.44, 2.35, 0, 0.34, 0, bpColor);
  addBlueprintBox(blueprintGroup, 2.15, 2.85, 0.85, 0, 2.0, 0, bpColor);
  addBlueprintBox(blueprintGroup, 1.25, 2.15, 0.72, -1.72, 1.65, 0, bpColor);
  addBlueprintBox(blueprintGroup, 1.25, 2.15, 0.72, 1.72, 1.65, 0, bpColor);
  addBlueprintCone(blueprintGroup, 1.82, 1.05, 4, 0, 4.35, 0, bpColor, Math.PI / 4);
  addBlueprintCone(blueprintGroup, 1.05, 0.72, 4, -1.72, 3.25, 0, bpColor, Math.PI / 4);
  addBlueprintCone(blueprintGroup, 1.05, 0.72, 4, 1.72, 3.25, 0, bpColor, Math.PI / 4);

  // ---------- STAGES 0..3: Marble Terrace, Ceremonial Stairs, Drum Bases & Guardian Lions, Balustrades ----------

  // Stage 0: Carved white-marble stepped ceremonial courtyard platform (2 crisp stepped marble tiers)
  addBeveledBlock(stageGroups[0], 5.1, 0.2, 2.48, marbleTrim, 0, 0.22, 0, {
    bevel: 0.025,
    seed: 806,
  });
  addBeveledBlock(stageGroups[0], 4.65, 0.22, 2.02, whiteMarble, 0, 0.43, 0, {
    bevel: 0.022,
    seed: 807,
  });

  // Stage 1: Front & rear carved white-marble ceremonial stair flights with central imperial danbi ramp
  for (const dir of [-1, 1]) {
    addCarvedStairs(stageGroups[1], {
      steps: 4,
      width: 1.72,
      totalHeight: 0.42,
      totalDepth: 0.74,
      color: whiteMarble,
      cheekColor: marbleTrim,
      x: 0,
      y: 0.12,
      z: dir * 1.48,
      rotY: dir > 0 ? 0 : Math.PI,
      hasCheeks: true,
      seed: 810 + dir,
    });
    // Central carved royal dragon-slab ramp (danbi) inlaid along the stair center
    addBeveledBlock(stageGroups[1], 0.44, 0.08, 0.78, imperialGold, 0, 0.34, dir * 1.48, {
      bevel: 0.012,
      rx: dir * 0.48,
      roughness: 0.46,
      metalness: 0.4,
      seed: 814 + dir,
    });
  }

  // Stage 2: White-marble drum pedestals (baogushi) & twin guardian stone lion plinths
  const pillarXs = [-2.12, -0.96, 0.96, 2.12];
  pillarXs.forEach((px, i) => {
    // Stepped marble collar plinth + carved drum bolster stone (baogushi)
    addBeveledBlock(stageGroups[2], 0.48, 0.28, 0.56, whiteMarble, px, 0.68, 0, {
      bevel: 0.024,
      seed: 818 + i,
    });
    const drumGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.22, 10);
    drumGeo.rotateZ(Math.PI / 2);
    addShaded(stageGroups[2], drumGeo, marbleTrim, {
      x: px,
      y: 0.76,
      z: 0.24,
      seed: 822 + i,
    });
    addShaded(stageGroups[2], drumGeo, marbleTrim, {
      x: px,
      y: 0.76,
      z: -0.24,
      seed: 826 + i,
    });
  });

  // Twin flanking guardian stone lions (shishi) perched on carved marble pedestals at front courtyard
  for (const side of [-1, 1]) {
    const lx = side * 1.36;
    const lz = 1.62;
    addBeveledBlock(stageGroups[2], 0.42, 0.34, 0.48, whiteMarble, lx, 0.29, lz, {
      bevel: 0.02,
      seed: 830 + side,
    });
    addBeveledBlock(stageGroups[2], 0.46, 0.07, 0.52, marbleTrim, lx, 0.48, lz, {
      bevel: 0.01,
      seed: 832 + side,
    });
    // Stylized low-poly seated guardian stone lion sculpture
    addBeveledBlock(stageGroups[2], 0.22, 0.26, 0.26, whiteMarble, lx, 0.64, lz - 0.02, {
      bevel: 0.03,
      seed: 834 + side,
    });
    addShaded(stageGroups[2], new THREE.DodecahedronGeometry(0.14, 0), whiteMarble, {
      x: lx,
      y: 0.84,
      z: lz + 0.05,
      jitter: 0.03,
      seed: 836 + side,
    });
    addShaded(stageGroups[2], new THREE.OctahedronGeometry(0.055, 0), imperialGold, {
      x: lx + side * 0.07,
      y: 0.58,
      z: lz + 0.15,
      roughness: 0.36,
      metalness: 0.55,
      seed: 838 + side,
    });
  }

  // Stage 3: Carved white-marble courtyard balustrades with lotus-bud newel finials
  for (const dir of [-1, 1]) {
    for (const side of [-1, 1]) {
      addBalustrade(stageGroups[3], {
        length: 1.38,
        height: 0.3,
        color: whiteMarble,
        trimColor: marbleTrim,
        x: side * 1.68,
        y: 0.54,
        z: dir * 0.96,
        posts: 5,
        seed: 840 + dir * 2 + side,
      });
      // Carved lotus-bud finial on outer corner post
      addShaded(stageGroups[3], new THREE.OctahedronGeometry(0.068, 0), whiteMarble, {
        x: side * 2.34,
        y: 0.92,
        z: dir * 0.96,
        seed: 848 + dir * 2 + side,
      });
    }
  }

  // ---------- STAGES 4..7: Vermilion Columns, Tie-Beams, Emerald Fretwork Transoms, Central Entablature ----------

  // Stage 4: Four towering vermilion-lacquer paifang columns with gilded bronze collar bands
  pillarXs.forEach((px, i) => {
    const isCenter = i === 1 || i === 2;
    const h = isCenter ? 2.75 : 2.18;
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.115, 0.132, h, 10), vermilion, {
      x: px,
      y: 0.82 + h * 0.5,
      z: 0,
      seed: 854 + i,
    });
    // Gilded collar rings & vermilion plinth sleeves
    addShaded(stageGroups[4], new THREE.CylinderGeometry(0.15, 0.155, 0.12, 10), imperialGold, {
      x: px,
      y: 0.88,
      z: 0,
      roughness: 0.34,
      metalness: 0.6,
      seed: 858 + i,
    });
    // Diagonal timber bracing buttresses front & rear of each column
    for (const dz of [-0.32, 0.32]) {
      addBeveledBlock(stageGroups[4], 0.08, 1.18, 0.09, deepLacquer, px, 1.32, dz, {
        bevel: 0.01,
        rx: dz > 0 ? -0.34 : 0.34,
        seed: 862 + i,
      });
    }
  });

  // Stage 5: Lower vermilion tie-beams (efang) spanning all 3 bays + gilded cloud-scroll spandrels
  // Central grand bay lower & upper tie-beams
  addBeveledBlock(stageGroups[5], 2.02, 0.18, 0.24, vermilion, 0, 2.32, 0, {
    bevel: 0.016,
    seed: 868,
  });
  addBeveledBlock(stageGroups[5], 2.04, 0.07, 0.26, emeraldDougong, 0, 2.44, 0, {
    bevel: 0.008,
    seed: 869,
  });
  // Left & right bay lower tie-beams
  for (const side of [-1, 1]) {
    addBeveledBlock(stageGroups[5], 1.2, 0.16, 0.22, vermilion, side * 1.54, 1.98, 0, {
      bevel: 0.015,
      seed: 870 + side,
    });
    // Gilded carved cloud-scroll knee brackets under central and side bay corners
    addBeveledBlock(stageGroups[5], 0.24, 0.24, 0.14, imperialGold, side * 0.82, 2.16, 0, {
      bevel: 0.02,
      roughness: 0.36,
      metalness: 0.56,
      seed: 874 + side,
    });
  }

  // Stage 6: Pierced emerald-and-gold fretwork transom panels (huaban) across side bays
  for (const side of [-1, 1]) {
    const bx = side * 1.54;
    addBeveledBlock(stageGroups[6], 1.16, 0.14, 0.22, emeraldDougong, bx, 2.48, 0, {
      bevel: 0.014,
      seed: 878 + side,
    });
    // Rhythmic vertical gilded mullions inside the side bay transom frieze
    for (let m = -2; m <= 2; m++) {
      addBeveledBlock(stageGroups[6], 0.055, 0.36, 0.14, imperialGold, bx + m * 0.21, 2.24, 0, {
        bevel: 0.006,
        roughness: 0.36,
        metalness: 0.56,
        seed: 882 + m,
      });
    }
    // Deep-jade inlaid backing lattice bar
    addBeveledBlock(stageGroups[6], 1.06, 0.12, 0.12, jadeDark, bx, 2.24, 0, {
      bevel: 0.008,
      seed: 888 + side,
    });
  }

  // Stage 7: Central bay grand upper entablature frame with layered jade-and-gold beams
  addBeveledBlock(stageGroups[7], 2.1, 0.2, 0.26, emeraldDougong, 0, 3.06, 0, {
    bevel: 0.016,
    seed: 892,
  });
  addBeveledBlock(stageGroups[7], 2.06, 0.14, 0.24, vermilion, 0, 3.24, 0, {
    bevel: 0.014,
    seed: 893,
  });
  for (const sx of [-0.62, 0.62]) {
    addBeveledBlock(stageGroups[7], 0.1, 0.54, 0.18, vermilion, sx, 2.74, 0, {
      bevel: 0.01,
      seed: 894 + sx,
    });
  }

  // ---------- STAGES 8..11: Layered Emerald & Gold Dougong Brackets, Calligraphic Plaque, Side Roofs ----------

  // Stage 8: Layered emerald-and-gold dougong bracket tiers crowning both side bays
  for (const side of [-1, 1]) {
    const bx = side * 1.54;
    for (let d = -2; d <= 2; d++) {
      const dx = bx + d * 0.25;
      addBeveledBlock(stageGroups[8], 0.12, 0.11, 0.36, emeraldDougong, dx, 2.6, 0, {
        bevel: 0.008,
        seed: 898 + d,
      });
      addBeveledBlock(stageGroups[8], 0.15, 0.09, 0.48, imperialGold, dx, 2.7, 0, {
        bevel: 0.008,
        roughness: 0.36,
        metalness: 0.54,
        seed: 904 + d,
      });
    }
  }

  // Stage 9: Monumental multi-tiered emerald-and-gold dougong bracket clusters crowning the central bay
  for (let d = -3; d <= 3; d++) {
    const dx = d * 0.3;
    addBeveledBlock(stageGroups[9], 0.13, 0.12, 0.42, jadeDark, dx, 3.36, 0, {
      bevel: 0.008,
      seed: 912 + d,
    });
    addBeveledBlock(stageGroups[9], 0.16, 0.11, 0.56, emeraldDougong, dx, 3.47, 0, {
      bevel: 0.008,
      seed: 920 + d,
    });
    addBeveledBlock(stageGroups[9], 0.18, 0.09, 0.68, imperialGold, dx, 3.57, 0, {
      bevel: 0.008,
      roughness: 0.34,
      metalness: 0.56,
      seed: 928 + d,
    });
  }

  // Stage 10: Calligraphic imperial gold-and-vermilion plaque tablet (bian'e) at center bay
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0, 2.76, 0);
  // Carved imperial gilded outer frame
  addBeveledBlock(plaqueGroup, 0.98, 0.56, 0.22, imperialGold, 0, 0, 0, {
    bevel: 0.022,
    roughness: 0.34,
    metalness: 0.6,
    seed: 936,
  });
  // Deep-vermilion lacquer plaque faces (front & rear)
  addBeveledBlock(plaqueGroup, 0.84, 0.42, 0.26, deepLacquer, 0, 0, 0, {
    bevel: 0.012,
    seed: 937,
  });
  // Stylized calligraphic golden stroke emblem relief on both faces
  for (const fz of [-0.14, 0.14]) {
    addMesh(
      plaqueGroup,
      new THREE.BoxGeometry(0.46, 0.05, 0.03),
      goldGlowMat,
      0,
      0.08,
      fz,
      false,
      false,
    );
    addMesh(
      plaqueGroup,
      new THREE.BoxGeometry(0.055, 0.28, 0.03),
      goldGlowMat,
      0,
      0,
      fz,
      false,
      false,
    );
    addMesh(
      plaqueGroup,
      new THREE.BoxGeometry(0.32, 0.045, 0.03),
      goldGlowMat,
      0,
      -0.07,
      fz,
      false,
      false,
    );
    // Twin red auspicious imperial seal stamps
    addMesh(
      plaqueGroup,
      new THREE.BoxGeometry(0.08, 0.08, 0.03),
      crimsonGlowMat,
      -0.32,
      0,
      fz,
      false,
      false,
    );
    addMesh(
      plaqueGroup,
      new THREE.BoxGeometry(0.08, 0.08, 0.03),
      crimsonGlowMat,
      0.32,
      0,
      fz,
      false,
      false,
    );
  }
  stageGroups[10].add(plaqueGroup);

  // Stage 11: Sweeping imperial glazed-gold upturned roofs crowning both flanking side bays
  for (const side of [-1, 1]) {
    const sideRoof = addPagodaRoof(stageGroups[11], {
      x: side * 1.56,
      y: 2.72,
      z: 0,
      width: 1.52,
      height: 0.74,
      roofColor: imperialGold,
      woodColor: timberDark,
      trimColor: vermilion,
      seed: 940 + side,
    });
    sideRoof.scale.set(1.04, 1, 0.72);
  }

  // ---------- STAGES 12..15: Double Imperial Glazed-Gold Eaves, Attic Frieze & Chiwen Ridge Finials ----------

  // Stage 12: Central bay lower sweeping upturned imperial glazed-gold eave skirt
  const lowerCentralRoof = addPagodaRoof(stageGroups[12], {
    x: 0,
    y: 3.56,
    z: 0,
    width: 2.48,
    height: 0.78,
    roofColor: imperialGold,
    woodColor: emeraldDougong,
    trimColor: vermilion,
    seed: 948,
  });
  lowerCentralRoof.scale.set(1.1, 0.92, 0.62);

  // Stage 13: Upper central imperial mezzanine frieze between double eaves
  addBeveledBlock(stageGroups[13], 1.72, 0.38, 0.52, vermilion, 0, 4.18, 0, {
    bevel: 0.018,
    seed: 952,
  });
  addBeveledBlock(stageGroups[13], 1.84, 0.1, 0.62, emeraldDougong, 0, 4.38, 0, {
    bevel: 0.012,
    seed: 953,
  });
  for (const fx of [-0.52, 0, 0.52]) {
    for (const fz of [-0.28, 0.28]) {
      addMesh(
        stageGroups[13],
        new THREE.OctahedronGeometry(0.068, 0),
        goldMat,
        fx,
        4.18,
        fz,
        false,
        false,
      );
    }
  }

  // Stage 14: Crowning upper sweeping imperial glazed-gold double-eave roof
  const upperCentralRoof = addPagodaRoof(stageGroups[14], {
    x: 0,
    y: 4.38,
    z: 0,
    width: 2.25,
    height: 0.95,
    roofColor: imperialGold,
    woodColor: timberDark,
    trimColor: vermilion,
    seed: 956,
  });
  upperCentralRoof.scale.set(1.12, 1.0, 0.6);

  // Sculpted imperial glazed ridge beam crowning the central roof peak
  const ridgeY = 5.34;
  addBeveledBlock(stageGroups[14], 1.38, 0.14, 0.16, imperialGold, 0, ridgeY, 0, {
    bevel: 0.018,
    roughness: 0.34,
    metalness: 0.58,
    seed: 960,
  });

  // Stage 15: Twin sculpted guardian ridge finials (chiwen) + central flaming-pearl jewel
  for (const side of [-1, 1]) {
    const chiwen = new THREE.Group();
    chiwen.position.set(side * 0.68, ridgeY + 0.04, 0);
    // Curled auspicious dragon-tail finial curving gracefully inward
    const curlGeo = loftProfile(
      [
        { y: 0, rx: 0.09, rz: 0.085 },
        { y: 0.14, rx: 0.08, rz: 0.075, ox: side * 0.04 },
        { y: 0.28, rx: 0.065, rz: 0.06, ox: side * -0.02 },
        { y: 0.38, rx: 0.035, rz: 0.035, ox: side * -0.08 },
      ],
      6,
    );
    addShaded(chiwen, curlGeo, imperialGold, {
      roughness: 0.32,
      metalness: 0.62,
      seed: 964 + side,
    });
    addBeveledBlock(chiwen, 0.12, 0.12, 0.12, vermilion, side * -0.04, 0.09, 0, {
      bevel: 0.015,
      seed: 966 + side,
    });
    stageGroups[15].add(chiwen);
  }
  // Central gilded lotus base & glowing flaming pearl jewel
  addShaded(stageGroups[15], new THREE.CylinderGeometry(0.11, 0.15, 0.12, 8), emeraldDougong, {
    y: ridgeY + 0.12,
    seed: 970,
  });
  addMesh(
    stageGroups[15],
    new THREE.OctahedronGeometry(0.14, 0),
    goldGlowMat,
    0,
    ridgeY + 0.32,
    0,
    false,
    false,
  );

  // ---------- EMBELLISHMENT [0]: Potted Plum-Blossom & Kumquat Trees, Stone Courtyard Lanterns ----------
  // Twin potted blooming plum-blossom trees flanking the rear/side courtyard corners
  for (const [px, pz, rot] of [
    [-2.42, -1.38, 0.4],
    [2.42, -1.32, -0.5],
  ] as [number, number, number][]) {
    // Glazed vermilion-and-gold imperial planter pot
    addShaded(embellishmentGroups[0], new THREE.CylinderGeometry(0.32, 0.22, 0.36, 8), vermilion, {
      x: px,
      y: 0.3,
      z: pz,
      seed: 975 + Math.round(px * 10),
    });
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.35, 0.33, 0.06, 8),
      imperialGold,
      {
        x: px,
        y: 0.48,
        z: pz,
        roughness: 0.36,
        metalness: 0.55,
        seed: 978 + Math.round(px * 10),
      },
    );
    addSakuraTree(embellishmentGroups[0], px, 0.46, pz, {
      scale: 0.72,
      rotY: rot,
      blossomColor: 0xe85a82,
      highlightColor: 0xffb3c8,
      trunkColor: 0x452b25,
      seed: 980 + Math.round(px * 10),
    });
  }

  // Twin auspicious potted golden kumquat trees framing the front courtyard approach
  for (const side of [-1, 1]) {
    const kx = side * 2.22;
    const kz = 1.48;
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.24, 0.18, 0.28, 8),
      emeraldDougong,
      {
        x: kx,
        y: 0.26,
        z: kz,
        seed: 985 + side,
      },
    );
    addShaded(embellishmentGroups[0], new THREE.DodecahedronGeometry(0.32, 1), 0x2a7d4a, {
      x: kx,
      y: 0.64,
      z: kz,
      jitter: 0.04,
      seed: 988 + side,
    });
    // Tiny golden kumquat fruits dotting the lush green shrub
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2 + side * 0.4;
      addMesh(
        embellishmentGroups[0],
        new THREE.OctahedronGeometry(0.052, 0),
        goldMat,
        kx + Math.cos(a) * 0.26,
        0.58 + (f % 3) * 0.1,
        kz + Math.sin(a) * 0.26,
        false,
        false,
      );
    }
  }

  // Four carved white-marble stone courtyard lanterns flanking the ceremonial walkway
  for (const [lx, lz] of [
    [-1.48, 2.25],
    [1.48, 2.25],
    [-1.48, -2.15],
    [1.48, -2.15],
  ] as [number, number][]) {
    addBeveledBlock(embellishmentGroups[0], 0.24, 0.14, 0.24, whiteMarble, lx, 0.19, lz, {
      bevel: 0.015,
      seed: 992,
    });
    addShaded(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.065, 0.08, 0.44, 6),
      marbleTrim,
      {
        x: lx,
        y: 0.46,
        z: lz,
        seed: 993,
      },
    );
    addMesh(
      embellishmentGroups[0],
      new THREE.CylinderGeometry(0.09, 0.09, 0.16, 6),
      goldGlowMat,
      lx,
      0.76,
      lz,
      false,
      false,
    );
    addShaded(embellishmentGroups[0], new THREE.ConeGeometry(0.22, 0.14, 6), whiteMarble, {
      x: lx,
      y: 0.9,
      z: lz,
      seed: 994,
    });
  }

  // ---------- EMBELLISHMENT [1]: Twin Hanging Red Silk Lanterns Under Every Bay & Golden Illumination ----------
  const silkLanterns: THREE.Group[] = [];
  const lanternCoords: [number, number, number, number][] = [
    [-0.48, 2.25, 0.16, 0.88],
    [0.48, 2.25, 0.16, 0.88],
    [-1.76, 1.92, 0.12, 0.72],
    [-1.32, 1.92, 0.12, 0.72],
    [1.32, 1.92, 0.12, 0.72],
    [1.76, 1.92, 0.12, 0.72],
  ];
  lanternCoords.forEach(([lx, ly, lz, sc], idx) => {
    silkLanterns.push(
      addGlowingLantern(embellishmentGroups[1], {
        x: lx,
        y: ly,
        z: lz,
        scale: sc,
        style: 'silk',
        color: 0xff3b2f,
        frameColor: imperialGold,
        cordLength: 0.18,
        hasTassel: true,
        seed: 1000 + idx,
      }),
    );
  });

  // Golden ceremonial archway illumination beams
  const archBeam = createVolumetricBeam({
    topRadius: 0.58,
    bottomRadius: 1.05,
    height: 2.35,
    color: 0xffc65c,
    opacity: 0.2,
  });
  addMesh(embellishmentGroups[1], archBeam.geometry, archBeam.material, 0, 1.65, 0, false, false);

  // ---------- EMBELLISHMENT [2]: Rising Golden-Red Confetti & Ember Motes (plus Swaying Lanterns) ----------
  const emberMotes = addDriftingParticles(embellishmentGroups[2], {
    count: 26,
    kind: 'mote',
    colors: [imperialGold, 0xff5a3d, 0xffe28a, vermilion],
    spread: 3.3,
    minY: 0.55,
    maxY: 5.7,
    size: 0.062,
    seed: 1015,
  });

  // ---------- EMBELLISHMENT [3]: Festive Gold-and-Crimson Firework Bursts & Auspicious Clouds ----------
  const fireworks = [
    addFireworkBurst(embellishmentGroups[3], {
      x: -1.95,
      y: 5.45,
      z: -1.1,
      radius: 0.72,
      rays: 12,
      primaryColor: imperialGold,
      secondaryColor: vermilion,
      coreColor: 0xfff3c4,
      seed: 1020,
    }),
    addFireworkBurst(embellishmentGroups[3], {
      x: 1.9,
      y: 5.75,
      z: -0.95,
      radius: 0.78,
      rays: 14,
      primaryColor: 0xff4538,
      secondaryColor: imperialGold,
      coreColor: 0xffeaa0,
      seed: 1025,
    }),
    addFireworkBurst(embellishmentGroups[3], {
      x: 0.15,
      y: 6.1,
      z: -1.85,
      radius: 0.62,
      rays: 10,
      primaryColor: imperialGold,
      secondaryColor: 0xff8a4c,
      coreColor: 0xffffff,
      seed: 1030,
    }),
  ];

  const auspiciousClouds = [
    addSculptedCloud(embellishmentGroups[3], -2.35, 4.7, -1.75, 0.84, 0xfaf0df, 1035),
    addSculptedCloud(embellishmentGroups[3], 2.4, 4.9, -1.55, 0.76, 0xf7e6cf, 1040),
    addSculptedCloud(embellishmentGroups[3], -0.4, 5.4, -2.25, 0.72, 0xfdf4e7, 1045),
  ];

  // ---------- ANIMATION LOOP ----------
  const animate = (elapsed: number, structuralStage: number, embellishmentTier: number) => {
    if (structuralStage < 8 && embellishmentTier < 2) {
      hearthLight.intensity = 0;
    } else {
      const stageFactor = Math.min(1, Math.max(0, (structuralStage - 7) / 9));
      const embBoost = embellishmentTier >= 2 ? 0.34 + (embellishmentTier - 2) * 0.14 : 0;
      const base = Math.max(0.35, 0.56 + stageFactor * 0.56 + embBoost);
      hearthLight.intensity = Math.min(1.75, Math.max(0.15, base + Math.sin(elapsed * 2.4) * 0.08));
    }

    // Gently swaying twin silk lanterns beneath every bay
    silkLanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 1.7 + i * 1.05) * 0.095;
      l.rotation.x = Math.cos(elapsed * 1.3 + i * 0.8) * 0.05;
    });

    // Rising golden-red ember / confetti motes looping smoothly upward
    const minY = 0.55;
    const spanY = 5.15;
    for (const p of emberMotes.particles) {
      const rise = (elapsed * p.speed * 0.55 + p.phase) % spanY;
      p.mesh.position.set(
        p.baseX + Math.sin(elapsed * 0.9 + p.phase) * 0.22,
        minY + rise,
        p.baseZ + Math.cos(elapsed * 0.8 + p.phase) * 0.2,
      );
      p.mesh.rotation.y = elapsed * p.spinSpeed;
      p.mesh.rotation.x = elapsed * p.spinSpeed * 0.5;
    }

    // Festive pulsing firework bursts
    fireworks.forEach((fw, i) => {
      const cycle = (elapsed * 0.45 + i * 0.34) % 1;
      const bloom = 0.64 + 0.44 * Math.sin(cycle * Math.PI);
      fw.scale.setScalar(bloom);
      fw.rotation.y = elapsed * (i % 2 === 0 ? 0.34 : -0.28);
    });

    // Soft archway light pulse
    archBeam.material.opacity = 0.17 + 0.05 * Math.sin(elapsed * 1.9);

    // Subtle cloud drift
    auspiciousClouds.forEach((c, i) => {
      c.position.x += Math.sin(elapsed * 0.24 + i * 2.0) * 0.0008;
    });
  };

  return {
    ...scaffold,
    animate,
  };
}
