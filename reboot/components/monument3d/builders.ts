import * as THREE from 'three';
import type { TaskStructureId } from '@/reboot/progression/livingWorlds';

export type MaterialTone = 'terracotta' | 'cobalt' | 'jade';

export type BuiltStructureScene = {
  root: THREE.Group;
  islandGroup: THREE.Group;
  blueprintGroup: THREE.Group;
  /** Exactly 6 progressive architectural tiers (index 0..5). */
  tierGroups: THREE.Group[];
  /** Threshold effects unlocked at >=3 (rays), >=5 (motion), >=6 (crown). */
  raysGroup: THREE.Group;
  crownGroup: THREE.Group;
  /** Up to 8 orbiting sky lanterns for tasks #7+. */
  lanternMeshes: THREE.Group[];
  /** Warm local architectural glow light (enabled once tier >= 2/3). */
  hearthLight: THREE.PointLight;
  /** Per-frame kinetic animations (sails, beams, petals, water, clouds, rings, bells). */
  animate: (elapsed: number, builtCount: number) => void;
  /** Sky & fog palette calibrated for this structure. */
  atmosphere: {
    dayBg: number;
    goldenBg: number;
    twilightBg: number;
    darkBg: number;
    sunColor: number;
    hemiSky: number;
    hemiGround: number;
  };
};

const TONE_COLORS: Record<MaterialTone, number> = {
  terracotta: 0xdf563b,
  cobalt: 0x3b6ee6,
  jade: 0x2b9962,
};

function toneColor(tones: MaterialTone[], idx: number, fallback: number): number {
  const t = tones[idx];
  return t ? TONE_COLORS[t] : fallback;
}

/* ---------- Shared Flat-Shaded Low-Poly Primitives ---------- */

function matte(color: number, roughness = 0.9, metalness = 0.04): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function emissiveGlow(color: number, intensity = 1.15): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.4,
    metalness: 0.05,
    flatShading: true,
  });
}

function rayMaterial(color: number, opacity = 0.14): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, segs), mat, x, y, z);
}

function addCone(
  parent: THREE.Object3D,
  r: number,
  h: number,
  segs: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  return addMesh(parent, new THREE.ConeGeometry(r, h, segs), mat, x, y, z);
}

function addStairs(
  parent: THREE.Object3D,
  steps: number,
  width: number,
  totalHeight: number,
  totalDepth: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const sh = totalHeight / steps;
  const sd = totalDepth / steps;
  for (let i = 0; i < steps; i++) {
    const h = sh * (i + 1);
    addBox(g, width, h, sd * 1.02, mat, 0, h / 2, -totalDepth / 2 + sd * (i + 0.5));
  }
  parent.add(g);
  return g;
}

function addCypress(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x3b8c62,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addCyl(g, 0.07, 0.1, 0.35, 5, matte(0x6e4e3a), 0, 0.175, 0);
  addCone(g, 0.32, 1.35, 6, matte(color), 0, 1.0, 0);
  parent.add(g);
  return g;
}

function addPineTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0x2a7d56,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addCyl(g, 0.08, 0.12, 0.4, 5, matte(0x634532), 0, 0.2, 0);
  addCone(g, 0.52, 0.72, 6, matte(color), 0, 0.68, 0);
  addCone(g, 0.4, 0.65, 6, matte(color + 0x0c140c), 0, 1.05, 0);
  addCone(g, 0.26, 0.55, 6, matte(color + 0x142014), 0, 1.38, 0);
  parent.add(g);
  return g;
}

function addLeafyTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  leafColor: number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addCyl(g, 0.07, 0.12, 0.65, 5, matte(0x6c4d3b), 0, 0.32, 0);
  addMesh(g, new THREE.DodecahedronGeometry(0.45, 0), matte(leafColor), 0, 0.88, 0);
  addMesh(g, new THREE.DodecahedronGeometry(0.32, 0), matte(leafColor), -0.26, 0.72, 0.14);
  addMesh(g, new THREE.DodecahedronGeometry(0.3, 0), matte(leafColor), 0.28, 0.76, -0.1);
  parent.add(g);
  return g;
}

function addLowPolyCloud(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  color = 0xfaf7f2,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const m = matte(color, 0.96, 0);
  addMesh(g, new THREE.DodecahedronGeometry(0.48, 0), m, 0, 0, 0, false, false);
  addMesh(g, new THREE.DodecahedronGeometry(0.35, 0), m, -0.44, -0.06, 0.05, false, false);
  addMesh(g, new THREE.DodecahedronGeometry(0.36, 0), m, 0.46, -0.04, -0.04, false, false);
  g.scale.y *= 0.62;
  parent.add(g);
  return g;
}

function addGoldenMotes(
  parent: THREE.Object3D,
  count: number,
  color: number,
  spread = 3.6,
  minY = 0.6,
  maxY = 4.6,
): THREE.Mesh[] {
  const mat = emissiveGlow(color, 1.3);
  const geo = new THREE.OctahedronGeometry(0.065, 0);
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
    const r = 1.2 + (((i * 37) % 100) / 100) * spread * 0.55;
    const y = minY + (((i * 53) % 100) / 100) * (maxY - minY);
    const m = addMesh(parent, geo, mat, Math.cos(angle) * r, y, Math.sin(angle) * r, false, false);
    m.userData = { baseY: y, phase: i * 1.1, speed: 0.7 + (i % 4) * 0.25 };
    motes.push(m);
  }
  return motes;
}

function addBlueprintBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color = 0x5c85e6,
): void {
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.34 }),
  );
  line.position.set(x, y, z);
  parent.add(line);
}

function createSkyLanterns(root: THREE.Object3D, count = 8): THREE.Group[] {
  const lanterns: THREE.Group[] = [];
  const positions = [
    { r: 3.1, y: 4.5, a: 0.3 },
    { r: 3.3, y: 4.9, a: 2.2 },
    { r: 2.8, y: 5.2, a: 4.1 },
    { r: 3.5, y: 4.2, a: 5.4 },
    { r: 2.5, y: 5.5, a: 1.2 },
    { r: 3.6, y: 4.7, a: 3.3 },
    { r: 2.9, y: 4.1, a: 4.9 },
    { r: 3.2, y: 5.4, a: 0.9 },
  ];
  const colors = [0xffc75f, 0xff8a65, 0xffe082, 0x80deea, 0xf48fb1, 0xffd54f, 0xa5d6a7, 0xb39ddb];
  const bodyGeo = new THREE.OctahedronGeometry(0.19, 0);
  const haloGeo = new THREE.OctahedronGeometry(0.32, 0);

  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const p = positions[i % positions.length];
    const c = colors[i % colors.length];
    addMesh(g, bodyGeo, emissiveGlow(c, 1.35), 0, 0, 0, false, false);
    addMesh(g, haloGeo, rayMaterial(c, 0.22), 0, 0, 0, false, false);
    g.position.set(Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r);
    g.userData = { ...p, idx: i };
    g.visible = false;
    root.add(g);
    lanterns.push(g);
  }
  return lanterns;
}

function createFloatingIslandBase(
  parent: THREE.Object3D,
  topColor: number,
  rockColor: number,
  rimColor: number,
  radius = 3.1,
  height = 1.65,
): void {
  // Inverted faceted low-poly floating island spire
  const rock = addCyl(
    parent,
    radius,
    radius * 0.42,
    height,
    7,
    matte(rockColor),
    0,
    -height / 2 - 0.14,
    0,
  );
  rock.rotation.y = 0.25;
  // Crisp top turf/sandstone cap
  const cap = addCyl(parent, radius * 1.03, radius * 0.99, 0.3, 7, matte(topColor), 0, -0.02, 0);
  cap.rotation.y = 0.25;
  // Subtle lower accent bevel
  const bevel = addCyl(parent, radius * 0.98, radius * 0.92, 0.16, 7, matte(rimColor), 0, -0.22, 0);
  bevel.rotation.y = 0.25;
}

/* ============================================================================
 * 1. MONDAY — SUNLIT SANCTUARY (Monument Valley Pavilion & Archway Sun-Rays)
 * ============================================================================ */
function buildSanctuary(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const stone = matte(0xf5efe3);
  const stoneWarm = matte(0xe8decb);
  const terracotta = matte(toneColor(tones, 5, 0xdf563b));
  const accent0 = matte(toneColor(tones, 0, 0x3b6ee6));
  const accent1 = matte(toneColor(tones, 1, 0xdf563b));
  const accent2 = matte(toneColor(tones, 2, 0x2b9962));

  createFloatingIslandBase(islandGroup, 0xeae0cc, 0xcabca5, 0xd8cbb4, 3.25, 1.7);

  // Blueprint wireframe ghost
  addBlueprintBox(blueprintGroup, 3.4, 0.45, 3.4, 0, 0.35, 0);
  addBlueprintBox(blueprintGroup, 2.2, 2.0, 2.2, 0, 1.6, 0);
  addBlueprintBox(blueprintGroup, 2.4, 0.9, 2.4, 0, 3.05, 0);

  // Tier 1: Carved Limestone Courtyard, Steps & Inlaid Mosaic Diamond
  addBox(tierGroups[0], 3.4, 0.38, 3.4, stone, 0, 0.3, 0);
  addBox(tierGroups[0], 2.8, 0.18, 2.8, stoneWarm, 0, 0.56, 0);
  addStairs(tierGroups[0], 4, 1.15, 0.48, 0.95, stone, 0, 0.12, 2.08, 0);
  const inlay = addMesh(
    tierGroups[0],
    new THREE.CylinderGeometry(0.45, 0.45, 0.06, 4),
    accent0,
    0,
    0.66,
    0,
  );
  inlay.rotation.y = Math.PI / 4;

  // Tier 2: Four Fluted Colonnade Pillars + Corner Braziers
  const pillarCoords = [
    [-1.02, -1.02],
    [1.02, -1.02],
    [-1.02, 1.02],
    [1.02, 1.02],
  ];
  for (const [px, pz] of pillarCoords) {
    addBox(tierGroups[1], 0.38, 0.16, 0.38, stoneWarm, px, 0.72, pz);
    addBox(tierGroups[1], 0.28, 1.65, 0.28, stone, px, 1.6, pz);
    addBox(tierGroups[1], 0.38, 0.14, 0.38, accent1, px, 2.42, pz);
  }
  // Two flanking stone braziers on front corners
  addCyl(tierGroups[1], 0.18, 0.12, 0.32, 6, stoneWarm, -1.42, 0.65, 1.42);
  addCyl(tierGroups[1], 0.18, 0.12, 0.32, 6, stoneWarm, 1.42, 0.65, 1.42);

  // Tier 3: Pointed Monument Valley Archways + Suspended Glowing Hearth Lantern
  addBox(tierGroups[2], 2.52, 0.32, 2.52, stone, 0, 2.64, 0);
  addBox(tierGroups[2], 2.28, 0.16, 2.28, stoneWarm, 0, 2.88, 0);
  // Decorative arch brackets on all 4 sides
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.rotation.y = (i * Math.PI) / 2;
    addBox(g, 0.35, 0.35, 0.22, stone, -0.78, 2.34, 1.02);
    addBox(g, 0.35, 0.35, 0.22, stone, 0.78, 2.34, 1.02);
    const key = addMesh(g, new THREE.OctahedronGeometry(0.18, 0), accent2, 0, 2.64, 1.24);
    key.scale.set(0.9, 1.2, 0.6);
    tierGroups[2].add(g);
  }
  // Suspended golden hearth lantern inside center of pavilion
  addCyl(tierGroups[2], 0.025, 0.025, 0.65, 4, matte(0x8e7c66), 0, 2.2, 0);
  const hearthLantern = addMesh(
    tierGroups[2],
    new THREE.OctahedronGeometry(0.26, 0),
    emissiveGlow(0xffc95c, 1.4),
    0,
    1.72,
    0,
  );
  // Warm flames on the two corner braziers
  addMesh(
    tierGroups[2],
    new THREE.OctahedronGeometry(0.12, 0),
    emissiveGlow(0xff944d, 1.3),
    -1.42,
    0.88,
    1.42,
  );
  addMesh(
    tierGroups[2],
    new THREE.OctahedronGeometry(0.12, 0),
    emissiveGlow(0xff944d, 1.3),
    1.42,
    0.88,
    1.42,
  );

  // Tier 4: Cantilevered Side Cypress Terrace & Bench
  addBox(tierGroups[3], 1.25, 0.24, 1.55, stone, 2.05, 0.92, -0.15);
  addBox(tierGroups[3], 1.15, 0.12, 1.45, accent2, 2.05, 1.08, -0.15);
  addCypress(tierGroups[3], 2.28, 1.12, -0.52, 1.05, 0x328a5e);
  addCypress(tierGroups[3], 2.15, 1.12, 0.32, 0.78, 0x4ca877);
  addCypress(tierGroups[3], -1.85, 0.48, -1.45, 0.95, 0x2b7d54);
  addBox(tierGroups[3], 0.65, 0.12, 0.28, stoneWarm, 1.65, 1.22, 0.05);

  // Tier 5: Wrapping Monument Valley Ascent Staircase
  addStairs(tierGroups[4], 7, 0.62, 1.55, 1.65, stone, -1.78, 0.48, 0.15, 0);
  addBox(tierGroups[4], 0.72, 0.18, 0.72, stoneWarm, -1.78, 1.98, -0.82);
  addStairs(tierGroups[4], 4, 0.56, 0.85, 0.92, stone, -1.25, 2.02, -0.95, Math.PI / 2);

  // Tier 6: Sculpted Terracotta Pyramidal Pavilion Roof & Fluttering Paper Pennant
  const roof = addCone(tierGroups[5], 1.88, 1.12, 4, terracotta, 0, 3.52, 0);
  roof.rotation.y = Math.PI / 4;
  addBox(tierGroups[5], 2.66, 0.12, 2.66, matte(0xb53c24), 0, 2.98, 0);
  addCyl(tierGroups[5], 0.03, 0.04, 0.92, 5, stone, 0, 4.42, 0);
  const pennantGroup = new THREE.Group();
  pennantGroup.position.set(0, 4.72, 0);
  const flagGeo = new THREE.ConeGeometry(0.22, 0.72, 3);
  flagGeo.rotateZ(-Math.PI / 2);
  flagGeo.translate(0.36, 0, 0);
  addMesh(pennantGroup, flagGeo, matte(0xdf563b), 0, 0, 0);
  tierGroups[5].add(pennantGroup);

  // THRESHOLD 1 (>=3): Volumetric Golden Archway Sun-Rays!
  const ray1 = addMesh(
    raysGroup,
    new THREE.ConeGeometry(1.15, 3.6, 8, 1, true),
    rayMaterial(0xffe29a, 0.16),
    0,
    2.35,
    0,
    false,
    false,
  );
  const ray2 = addMesh(
    raysGroup,
    new THREE.ConeGeometry(0.75, 2.8, 6, 1, true),
    rayMaterial(0xffd073, 0.13),
    0.18,
    2.15,
    0.12,
    false,
    false,
  );
  ray2.rotation.z = -0.18;

  // THRESHOLD 3 (>=6): Drifting Low-Poly Clouds & Rising Golden Dust Motes
  const clouds = [
    addLowPolyCloud(crownGroup, -3.1, 3.6, -1.6, 0.85),
    addLowPolyCloud(crownGroup, 3.3, 4.0, -1.2, 0.7),
    addLowPolyCloud(crownGroup, 2.4, 2.9, 2.3, 0.55),
  ];
  const motes = addGoldenMotes(crownGroup, 16, 0xffe08a);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffb74d, 0, 7.5);
  hearthLight.position.set(0, 1.85, 0);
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
      dayBg: 0xf4eee3,
      goldenBg: 0xf9e5cc,
      twilightBg: 0x202642,
      darkBg: 0x131729,
      sunColor: 0xfff5e0,
      hemiSky: 0xfff7ec,
      hemiGround: 0xc2b29a,
    },
    animate: (t, builtCount) => {
      hearthLantern.rotation.y = t * 0.9;
      hearthLantern.position.y = 1.72 + Math.sin(t * 2.1) * 0.05;
      pennantGroup.rotation.y = Math.sin(t * 3.1) * 0.32;
      ray1.rotation.y = t * 0.15;
      (ray1.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(t * 1.6) * 0.04;
      (ray2.material as THREE.MeshBasicMaterial).opacity = 0.1 + Math.cos(t * 1.9) * 0.03;
      clouds.forEach((c, idx) => {
        c.position.x += Math.sin(t * 0.35 + idx * 2) * 0.002;
        c.position.y += Math.cos(t * 0.5 + idx) * 0.0012;
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.28;
        m.rotation.y = t * 1.4 + d.phase;
      });
      hearthLight.intensity = builtCount >= 3 ? 2.4 + Math.sin(t * 3.2) * 0.35 : 0;
    },
  };
}

/* ============================================================================
 * 2. TUESDAY — COASTAL LIGHTHOUSE (Sea-Stack, Harbor & Sweeping 360° Beam)
 * ============================================================================ */
function buildLighthouse(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const cream = matte(0xfaf5eb);
  const crimson = matte(toneColor(tones, 1, 0xdf563b));
  const slate = matte(0x3a4659);
  const wood = matte(0x8c6244);
  const copper = matte(0x2d9b7c);

  // Sea-stack basalt cliff + animated turquoise ocean ring
  const seaDisc = addCyl(islandGroup, 3.65, 3.3, 0.32, 9, matte(0x2699b5, 0.65, 0.1), 0, -0.25, 0);
  const cliff = addCyl(islandGroup, 2.05, 2.65, 1.35, 7, matte(0x4b5669), -0.15, 0.18, -0.15);
  cliff.rotation.y = 0.4;
  addCyl(islandGroup, 1.92, 2.05, 0.22, 7, matte(0x528f66), -0.15, 0.88, -0.15);

  addBlueprintBox(blueprintGroup, 1.2, 3.4, 1.2, -0.2, 2.6, -0.2, 0x2699b5);

  // Tier 1: Wooden Harbor Pier + Bobbing Origami Sailboat
  addBox(tierGroups[0], 0.85, 0.14, 1.75, wood, 1.7, 0.05, 1.2);
  for (const pz of [0.55, 1.15, 1.75]) {
    addCyl(tierGroups[0], 0.06, 0.07, 0.5, 5, wood, 1.36, -0.1, pz);
    addCyl(tierGroups[0], 0.06, 0.07, 0.5, 5, wood, 2.04, -0.1, pz);
  }
  const boat = new THREE.Group();
  boat.position.set(2.48, 0.02, 0.45);
  addMesh(
    boat,
    new THREE.CylinderGeometry(0.35, 0.22, 0.2, 4),
    matte(toneColor(tones, 0, 0x3b6ee6)),
    0,
    0,
    0,
  );
  addCyl(boat, 0.02, 0.02, 0.9, 4, wood, 0, 0.45, 0);
  const sail = addCone(boat, 0.34, 0.72, 3, cream, 0.08, 0.52, 0);
  sail.scale.z = 0.2;
  tierGroups[0].add(boat);

  // Tier 2: Red & Cream Striped Lighthouse Base + Door
  addCyl(tierGroups[1], 0.84, 0.98, 0.75, 8, cream, -0.2, 1.32, -0.2);
  addCyl(tierGroups[1], 0.75, 0.84, 0.55, 8, crimson, -0.2, 1.95, -0.2);
  addBox(tierGroups[1], 0.34, 0.52, 0.18, wood, -0.2, 1.22, 0.72);

  // Tier 3: Keeper's Cozy Terracotta Cottage + Cliff Steps + Glowing Windows
  addBox(tierGroups[2], 1.18, 0.72, 0.92, cream, 0.88, 1.3, 0.25);
  const cotRoof = addCone(
    tierGroups[2],
    0.96,
    0.56,
    4,
    matte(toneColor(tones, 2, 0xdf563b)),
    0.88,
    1.94,
    0.25,
  );
  cotRoof.rotation.y = Math.PI / 4;
  addBox(tierGroups[2], 0.24, 0.26, 0.06, emissiveGlow(0xffd066, 1.4), 0.88, 1.35, 0.72);
  addBox(tierGroups[2], 0.06, 0.26, 0.24, emissiveGlow(0xffd066, 1.4), 1.48, 1.35, 0.25);
  addStairs(tierGroups[2], 5, 0.5, 0.88, 0.95, matte(0x7c8696), 1.55, 0.06, 0.25, -Math.PI / 2);

  // Tier 4: Upper Striped Lighthouse Shaft & Catwalk Balcony
  addCyl(tierGroups[3], 0.66, 0.75, 0.65, 8, cream, -0.2, 2.55, -0.2);
  addCyl(tierGroups[3], 0.58, 0.66, 0.58, 8, crimson, -0.2, 3.16, -0.2);
  addCyl(tierGroups[3], 0.82, 0.72, 0.14, 8, slate, -0.2, 3.5, -0.2);
  // Subtle catwalk posts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addCyl(
      tierGroups[3],
      0.025,
      0.025,
      0.26,
      4,
      slate,
      -0.2 + Math.cos(a) * 0.74,
      3.66,
      -0.2 + Math.sin(a) * 0.74,
    );
  }

  // Tier 5: Glass Lantern Room + Continuously Sweeping 360° Volumetric Light Beam!
  addCyl(tierGroups[4], 0.48, 0.5, 0.58, 8, emissiveGlow(0xffe184, 1.5), -0.2, 3.85, -0.2);
  const beamPivot = new THREE.Group();
  beamPivot.position.set(-0.2, 3.88, -0.2);
  const beamGeo = new THREE.ConeGeometry(0.95, 4.4, 8, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(2.3, 0, 0);
  addMesh(beamPivot, beamGeo, rayMaterial(0xffe999, 0.22), 0, 0, 0, false, false);
  const beamOppGeo = new THREE.ConeGeometry(0.75, 3.6, 8, 1, true);
  beamOppGeo.rotateZ(-Math.PI / 2);
  beamOppGeo.translate(-1.9, 0, 0);
  addMesh(beamPivot, beamOppGeo, rayMaterial(0xffe999, 0.14), 0, 0, 0, false, false);
  tierGroups[4].add(beamPivot);

  // Tier 6: Copper Dome Cap, Weather Finial & Flanking Pines
  addCone(tierGroups[5], 0.64, 0.62, 8, copper, -0.2, 4.44, -0.2);
  addCyl(tierGroups[5], 0.025, 0.035, 0.42, 5, matte(0xe8b548), -0.2, 4.88, -0.2);
  addPineTree(tierGroups[5], -1.25, 0.92, 0.65, 0.72, 0x2a7d56);
  addPineTree(tierGroups[5], -1.15, 0.92, -1.05, 0.85, 0x236b48);

  // Threshold 1 (>=3): Warm Harbor Glow Halo
  addMesh(
    raysGroup,
    new THREE.ConeGeometry(1.0, 2.2, 8, 1, true),
    rayMaterial(0xffd27a, 0.14),
    0.88,
    2.2,
    0.25,
    false,
    false,
  );

  // Threshold 3 (>=6): Circling Low-Poly Sea Gulls + Clouds
  const gullsOrbit = new THREE.Group();
  gullsOrbit.position.set(-0.2, 4.45, -0.2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gull = new THREE.Group();
    const wingL = addBox(gull, 0.26, 0.03, 0.1, cream, -0.12, 0, 0);
    wingL.rotation.z = 0.28;
    const wingR = addBox(gull, 0.26, 0.03, 0.1, cream, 0.12, 0, 0);
    wingR.rotation.z = -0.28;
    gull.position.set(Math.cos(a) * 1.9, (i % 2) * 0.35, Math.sin(a) * 1.9);
    gull.rotation.y = -a;
    gullsOrbit.add(gull);
  }
  crownGroup.add(gullsOrbit);
  addLowPolyCloud(crownGroup, -3.0, 4.1, -1.4, 0.78);
  addLowPolyCloud(crownGroup, 2.9, 3.8, -1.8, 0.65);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffd166, 0, 8.5);
  hearthLight.position.set(0.3, 3.6, 0.3);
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
      dayBg: 0xe6f0f7,
      goldenBg: 0xf8e2cb,
      twilightBg: 0x162238,
      darkBg: 0x0f1729,
      sunColor: 0xfff8eb,
      hemiSky: 0xdff2ff,
      hemiGround: 0x266d85,
    },
    animate: (t, builtCount) => {
      seaDisc.position.y = -0.25 + Math.sin(t * 1.6) * 0.04;
      boat.position.y = 0.02 + Math.sin(t * 2.3) * 0.06;
      boat.rotation.z = Math.sin(t * 1.9) * 0.09;
      beamPivot.rotation.y = t * 0.85;
      gullsOrbit.rotation.y = -t * 0.45;
      gullsOrbit.position.y = 4.45 + Math.sin(t * 1.4) * 0.14;
      hearthLight.intensity = builtCount >= 3 ? 2.6 + Math.sin(t * 2.5) * 0.3 : 0;
    },
  };
}

/* ============================================================================
 * 3. WEDNESDAY — MEADOW WINDMILL (Dorfromantik Hilltop & Rotating Linen Sails)
 * ============================================================================ */
function buildWindmill(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const plaster = matte(0xf8f3e8);
  const timber = matte(0x7c583d);
  const wheat = matte(0xe8b53a);
  const slate = matte(toneColor(tones, 5, 0x4b5c78));

  createFloatingIslandBase(islandGroup, 0x6ea86a, 0x8f775d, 0x578c54, 3.3, 1.65);

  addBlueprintBox(blueprintGroup, 1.7, 3.0, 1.7, 0, 1.7, 0, 0x2b9962);

  // Tier 1: Cobblestone Path, Golden Wheat Terrace & Fence Posts
  addBox(tierGroups[0], 1.65, 0.24, 1.45, wheat, -1.35, 0.22, 0.72);
  addBox(tierGroups[0], 1.45, 0.18, 1.25, matte(0xf2c95c), -1.35, 0.36, 0.72);
  for (let i = 0; i < 4; i++) {
    addBox(tierGroups[0], 0.42, 0.08, 0.34, matte(0xd8cfc0), 0.1 + i * 0.28, 0.15, 1.3 + i * 0.34);
  }
  for (let i = 0; i < 4; i++) {
    addCyl(tierGroups[0], 0.045, 0.05, 0.36, 5, timber, -2.05 + i * 0.48, 0.3, 1.55);
  }
  addBox(tierGroups[0], 1.55, 0.05, 0.05, timber, -1.32, 0.38, 1.55);

  // Tier 2: Tapered Whitewashed Plaster Mill Tower + Timber Bands
  addCyl(tierGroups[1], 0.92, 1.18, 1.05, 8, matte(0xbcb2a2), 0, 0.62, 0);
  addCyl(tierGroups[1], 0.78, 0.94, 1.35, 8, plaster, 0, 1.8, 0);
  addBox(tierGroups[1], 0.36, 0.56, 0.16, timber, 0, 0.52, 1.08);
  addBox(tierGroups[1], 0.24, 0.26, 0.08, emissiveGlow(0xffd066, 1.35), 0, 1.75, 0.85);

  // Tier 3: Side Granary Shed, Timber Logs & Warm Porch Light
  addBox(tierGroups[2], 1.15, 0.85, 0.98, plaster, 1.35, 0.56, -0.15);
  const shedRoof = addCone(
    tierGroups[2],
    0.95,
    0.56,
    4,
    matte(toneColor(tones, 2, 0xdf563b)),
    1.35,
    1.26,
    -0.15,
  );
  shedRoof.rotation.y = Math.PI / 4;
  addBox(tierGroups[2], 0.24, 0.24, 0.06, emissiveGlow(0xffcf63, 1.4), 1.35, 0.62, 0.35);
  addCyl(tierGroups[2], 0.08, 0.08, 0.52, 5, timber, 1.5, 0.22, 0.62).rotation.z = Math.PI / 2;
  addCyl(tierGroups[2], 0.08, 0.08, 0.52, 5, timber, 1.5, 0.22, 0.78).rotation.z = Math.PI / 2;

  // Tier 4: Upper Timber Turret Deck & Gallery
  addCyl(tierGroups[3], 1.02, 0.86, 0.22, 8, timber, 0, 2.52, 0);
  addCyl(tierGroups[3], 0.74, 0.78, 0.65, 8, plaster, 0, 2.92, 0);
  addBox(tierGroups[3], 0.22, 0.22, 0.38, timber, 0, 3.0, 0.82);

  // Tier 5: Four Giant Rotating Linen Windmill Sails!
  const sailsHub = new THREE.Group();
  sailsHub.position.set(0, 3.02, 1.02);
  addCyl(sailsHub, 0.16, 0.16, 0.24, 6, matte(toneColor(tones, 4, 0xe49b23)), 0, 0, 0).rotation.x =
    Math.PI / 2;
  const linen = matte(0xfdf8ee);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    addBox(arm, 0.09, 1.75, 0.07, timber, 0, 0.88, 0);
    addBox(arm, 0.44, 1.35, 0.04, linen, 0.26, 1.02, 0.03);
    addBox(arm, 0.44, 0.08, 0.06, matte(toneColor(tones, 0, 0xdf563b)), 0.26, 1.62, 0.04);
    sailsHub.add(arm);
  }
  tierGroups[4].add(sailsHub);

  // Tier 6: Conical Slate Roof, Chimney & Orchard Trees
  addCone(tierGroups[5], 0.96, 1.02, 8, slate, 0, 3.74, 0);
  addBox(tierGroups[5], 0.24, 0.56, 0.24, matte(0xa8553a), 1.55, 1.52, -0.35);
  addLeafyTree(tierGroups[5], -1.65, 0.12, -1.15, 0x3b965e, 1.15);
  addLeafyTree(tierGroups[5], 1.75, 0.12, -1.35, 0x4ca86c, 0.95);
  addPineTree(tierGroups[5], -0.45, 0.12, -1.95, 0.85, 0x2b7d54);

  // Threshold 1 (>=3): Sunlit Meadow God Rays
  const sunShaft = addMesh(
    raysGroup,
    new THREE.ConeGeometry(1.5, 4.0, 8, 1, true),
    rayMaterial(0xffe8a3, 0.14),
    0.5,
    2.5,
    0.3,
    false,
    false,
  );
  sunShaft.rotation.z = 0.24;

  // Threshold 3 (>=6): Rising Chimney Smoke Puffs + Golden Pollen Motes + Clouds
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = addMesh(
      crownGroup,
      new THREE.DodecahedronGeometry(0.14 + i * 0.04, 0),
      matte(0xf5f0e6, 0.95, 0),
      1.55,
      1.9 + i * 0.45,
      -0.35,
      false,
      false,
    );
    p.userData = { idx: i };
    smokePuffs.push(p);
  }
  const motes = addGoldenMotes(crownGroup, 14, 0xffe066);
  addLowPolyCloud(crownGroup, -2.9, 4.2, -1.3, 0.8);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffcb66, 0, 7.5);
  hearthLight.position.set(0.6, 1.6, 1.2);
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
      dayBg: 0xeef5ec,
      goldenBg: 0xf9ebd2,
      twilightBg: 0x1d263b,
      darkBg: 0x141b2b,
      sunColor: 0xfff8e3,
      hemiSky: 0xf2faef,
      hemiGround: 0x5c8057,
    },
    animate: (t, builtCount) => {
      sailsHub.rotation.z = -t * 1.15;
      smokePuffs.forEach((p, i) => {
        const cycle = (t * 0.45 + i * 0.25) % 1;
        p.position.y = 1.85 + cycle * 1.6;
        p.position.x = 1.55 + Math.sin(cycle * 5 + i) * 0.18;
        const sc = 0.5 + cycle * 0.9;
        p.scale.setScalar(sc * (1 - cycle * 0.35));
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.25;
      });
      hearthLight.intensity = builtCount >= 3 ? 2.2 : 0;
    },
  };
}

/* ============================================================================
 * 4. THURSDAY — CELESTIAL OBSERVATORY (Split Dome & Orbiting Brass Rings)
 * ============================================================================ */
function buildObservatory(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const ivory = matte(0xf2ece0);
  const slate = matte(0x363e5c);
  const brass = matte(0xe5ad40, 0.45, 0.55);
  const accent = matte(toneColor(tones, 1, 0x6f52d9));

  createFloatingIslandBase(islandGroup, 0x3b4463, 0x262d45, 0x4a5478, 3.2, 1.85);
  addBlueprintBox(blueprintGroup, 2.2, 2.8, 2.2, 0, 1.6, 0, 0x9a80f5);

  // Tier 1: Octagonal Celestial Compass Courtyard
  addCyl(tierGroups[0], 2.35, 2.5, 0.26, 8, ivory, 0, 0.24, 0);
  addMesh(tierGroups[0], new THREE.TorusGeometry(1.75, 0.06, 5, 16), brass, 0, 0.38, 0).rotation.x =
    Math.PI / 2;
  addStairs(tierGroups[0], 4, 0.95, 0.36, 0.72, ivory, 0, 0.08, 2.35, 0);

  // Tier 2: Buttressed Stone Observatory Drum & Glowing Archway
  addCyl(tierGroups[1], 1.32, 1.42, 1.48, 8, ivory, 0, 1.12, 0);
  addCyl(tierGroups[1], 1.38, 1.38, 0.14, 8, slate, 0, 1.72, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const b = addBox(
      tierGroups[1],
      0.26,
      1.15,
      0.42,
      matte(0xe0d9ca),
      Math.cos(a) * 1.38,
      0.92,
      Math.sin(a) * 1.38,
    );
    b.rotation.y = -a + Math.PI / 2;
  }
  addBox(tierGroups[1], 0.42, 0.66, 0.16, emissiveGlow(0xffc966, 1.5), 0, 0.74, 1.34);

  // Tier 3: Elevated Deck Balcony & Twin Astrolabe Pillars
  addCyl(tierGroups[2], 1.62, 1.45, 0.16, 8, slate, 0, 1.88, 0);
  for (const sx of [-1.72, 1.72]) {
    addCyl(tierGroups[2], 0.16, 0.2, 0.85, 6, ivory, sx, 0.8, 0.65);
    addMesh(
      tierGroups[2],
      new THREE.OctahedronGeometry(0.18, 0),
      emissiveGlow(0x9a80f5, 1.25),
      sx,
      1.36,
      0.65,
    );
  }

  // Tier 4: Split Matte-Ivory Observatory Dome + Protruding Brass Telescope
  const domeL = addMesh(
    tierGroups[3],
    new THREE.SphereGeometry(1.26, 8, 6, 0, Math.PI * 0.86, 0, Math.PI / 2),
    ivory,
    -0.08,
    1.94,
    0,
  );
  domeL.rotation.y = 0.22;
  const domeR = addMesh(
    tierGroups[3],
    new THREE.SphereGeometry(1.26, 8, 6, Math.PI * 1.14, Math.PI * 0.86, 0, Math.PI / 2),
    ivory,
    0.08,
    1.94,
    0,
  );
  domeR.rotation.y = 0.22;
  // Brass telescope aiming skyward through the dome slit
  const scope = new THREE.Group();
  scope.position.set(0, 2.55, 0.15);
  scope.rotation.x = -0.68;
  addCyl(scope, 0.14, 0.2, 1.45, 7, brass, 0, 0.55, 0);
  addCyl(scope, 0.18, 0.15, 0.18, 7, accent, 0, 1.25, 0);
  tierGroups[3].add(scope);

  // Tier 5: Giant Rotating Golden Brass Armillary Rings!
  const ringOuter = new THREE.Group();
  ringOuter.position.set(0, 2.7, 0);
  addMesh(ringOuter, new THREE.TorusGeometry(1.75, 0.065, 5, 18), brass, 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addMesh(
      ringOuter,
      new THREE.OctahedronGeometry(0.13, 0),
      emissiveGlow(0xffe08a, 1.4),
      Math.cos(a) * 1.75,
      Math.sin(a) * 1.75,
      0,
    );
  }
  const ringInner = new THREE.Group();
  ringInner.position.set(0, 2.7, 0);
  addMesh(ringInner, new THREE.TorusGeometry(1.42, 0.05, 5, 16), accent, 0, 0, 0);
  tierGroups[4].add(ringOuter, ringInner);

  // Tier 6: Alpine Pines + Orbiting Faceted Crescent Moon
  addPineTree(tierGroups[5], -2.15, 0.14, -1.15, 0.9, 0x265954);
  addPineTree(tierGroups[5], 2.15, 0.14, -1.05, 0.82, 0x204d49);
  const moonPivot = new THREE.Group();
  moonPivot.position.set(0, 4.35, 0);
  addMesh(
    moonPivot,
    new THREE.IcosahedronGeometry(0.38, 0),
    emissiveGlow(0xf8e7bd, 1.15),
    2.1,
    0,
    0,
  );
  tierGroups[5].add(moonPivot);

  // Threshold 1 (>=3): Vertical Crystalline Starbeam Shaft!
  const starbeam = addMesh(
    raysGroup,
    new THREE.CylinderGeometry(0.18, 0.82, 4.4, 8, 1, true),
    rayMaterial(0xb49cf5, 0.18),
    0,
    3.3,
    0,
    false,
    false,
  );

  // Threshold 3 (>=6): Orbiting Diamond Stars
  const stars = addGoldenMotes(crownGroup, 18, 0xf8e7bd, 4.4, 1.6, 5.2);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0x9a80f5, 0, 8);
  hearthLight.position.set(0, 2.2, 1.2);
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
      dayBg: 0xe6e7f5,
      goldenBg: 0x352e54,
      twilightBg: 0x151933,
      darkBg: 0x0e1124,
      sunColor: 0xffe8c8,
      hemiSky: 0xc2b8f5,
      hemiGround: 0x242a47,
    },
    animate: (t, builtCount) => {
      ringOuter.rotation.y = t * 0.55;
      ringOuter.rotation.x = Math.sin(t * 0.4) * 0.35 + 0.4;
      ringInner.rotation.z = -t * 0.72;
      ringInner.rotation.x = 1.1;
      moonPivot.rotation.y = t * 0.25;
      starbeam.rotation.y = t * 0.4;
      (starbeam.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(t * 2.2) * 0.05;
      stars.forEach((s) => {
        const d = s.userData as { baseY: number; phase: number; speed: number };
        s.rotation.y = t * 1.5 + d.phase;
        s.scale.setScalar(0.7 + Math.sin(t * 2.5 + d.phase) * 0.3);
      });
      hearthLight.intensity = builtCount >= 3 ? 2.5 : 0;
    },
  };
}

/* ============================================================================
 * 5. FRIDAY — PAGODA TEA GARDEN (Koi Pond, Vermilion Bridge & Falling Sakura)
 * ============================================================================ */
function buildPagoda(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const jadeRoof = matte(0x287d63);
  const vermilion = matte(toneColor(tones, 0, 0xd9483b));
  const creamPaper = emissiveGlow(0xffdf99, 1.05);
  const darkWood = matte(0x4a352b);
  const stone = matte(0xd6cfc2);

  createFloatingIslandBase(islandGroup, 0x6ea177, 0x66736c, 0x4f7d5c, 3.3, 1.6);
  // Shimmering koi pond recessed in front-right of island
  const pond = addCyl(islandGroup, 1.45, 1.4, 0.12, 8, matte(0x2da5b0, 0.45, 0.1), 1.1, 0.14, 1.05);

  addBlueprintBox(blueprintGroup, 2.0, 3.2, 2.0, -0.35, 1.8, -0.35, 0xd9467c);

  // Tier 1: Curved Vermilion Footbridge, Lily Pads & Stepping Stones
  const bridge = new THREE.Group();
  bridge.position.set(1.1, 0.24, 1.05);
  bridge.rotation.y = -0.55;
  addBox(bridge, 0.72, 0.1, 0.65, vermilion, 0, 0.16, 0);
  const rampL = addBox(bridge, 0.65, 0.09, 0.65, vermilion, -0.58, 0.06, 0);
  rampL.rotation.z = 0.28;
  const rampR = addBox(bridge, 0.65, 0.09, 0.65, vermilion, 0.58, 0.06, 0);
  rampR.rotation.z = -0.28;
  addBox(bridge, 1.55, 0.05, 0.05, vermilion, 0, 0.36, 0.3);
  addBox(bridge, 1.55, 0.05, 0.05, vermilion, 0, 0.36, -0.3);
  tierGroups[0].add(bridge);
  // Lily pads & tiny pink lotus on pond
  addCyl(tierGroups[0], 0.22, 0.22, 0.04, 6, matte(0x3ca36a), 1.65, 0.22, 1.72);
  addMesh(tierGroups[0], new THREE.OctahedronGeometry(0.1, 0), matte(0xf58db0), 1.65, 0.28, 1.72);

  // Tier 2: Stone Base & Ground-Floor Shoji Tea Pavilion
  addBox(tierGroups[1], 2.25, 0.34, 2.25, stone, -0.35, 0.28, -0.35);
  addBox(tierGroups[1], 1.58, 0.96, 1.58, creamPaper, -0.35, 0.92, -0.35);
  for (const [cx, cz] of [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ]) {
    addBox(tierGroups[1], 0.16, 1.02, 0.16, vermilion, -0.35 + cx, 0.92, -0.35 + cz);
  }

  // Tier 3: Sweeping First Jade Pagoda Eaves
  const roof1 = addCone(tierGroups[2], 1.85, 0.62, 4, jadeRoof, -0.35, 1.68, -0.35);
  roof1.rotation.y = Math.PI / 4;
  addBox(tierGroups[2], 2.55, 0.08, 2.55, darkWood, -0.35, 1.4, -0.35);

  // Tier 4: Second Pagoda Story + Hanging Glowing Corner Lanterns
  addBox(tierGroups[3], 1.18, 0.78, 1.18, creamPaper, -0.35, 2.18, -0.35);
  for (const [cx, cz] of [
    [-0.62, -0.62],
    [0.62, -0.62],
    [-0.62, 0.62],
    [0.62, 0.62],
  ]) {
    addBox(tierGroups[3], 0.12, 0.82, 0.12, vermilion, -0.35 + cx, 2.18, -0.35 + cz);
    addMesh(
      tierGroups[3],
      new THREE.OctahedronGeometry(0.11, 0),
      emissiveGlow(0xffba49, 1.5),
      -0.35 + cx * 1.45,
      2.38,
      -0.35 + cz * 1.45,
    );
  }
  const roof2 = addCone(tierGroups[3], 1.48, 0.56, 4, jadeRoof, -0.35, 2.82, -0.35);
  roof2.rotation.y = Math.PI / 4;

  // Tier 5: Third Pagoda Story + Leaning Sculpted Pink Cherry Blossom Tree!
  addBox(tierGroups[4], 0.82, 0.62, 0.82, creamPaper, -0.35, 3.24, -0.35);
  const roof3 = addCone(tierGroups[4], 1.15, 0.54, 4, jadeRoof, -0.35, 3.78, -0.35);
  roof3.rotation.y = Math.PI / 4;
  // Sculpted Sakura Tree leaning gracefully beside the pond
  const sakura = addLeafyTree(tierGroups[4], 1.68, 0.14, -0.78, 0xf294b6, 1.38);
  sakura.rotation.z = 0.14;
  // Gently falling low-poly sakura petals!
  const petals: THREE.Mesh[] = [];
  const petalMat = matte(0xf9b4cd, 0.85, 0);
  const petalGeo = new THREE.BoxGeometry(0.11, 0.03, 0.08);
  for (let i = 0; i < 16; i++) {
    const p = addMesh(
      tierGroups[4],
      petalGeo,
      petalMat,
      0.8 + ((i * 29) % 100) / 50 - 0.6,
      0.6 + (i % 6) * 0.45,
      -1.2 + ((i * 43) % 100) / 40,
      false,
      false,
    );
    p.userData = { baseX: p.position.x, baseZ: p.position.z, phase: i * 0.7 };
    petals.push(p);
  }

  // Tier 6: Tall Golden Sorin Spire Finial & Bamboo Grove
  addCyl(tierGroups[5], 0.04, 0.08, 0.95, 6, matte(0xe8b53a, 0.4, 0.5), -0.35, 4.46, -0.35);
  addMesh(
    tierGroups[5],
    new THREE.OctahedronGeometry(0.14, 0),
    emissiveGlow(0xffe082, 1.4),
    -0.35,
    4.96,
    -0.35,
  );
  addCypress(tierGroups[5], -2.05, 0.14, 0.85, 0.85, 0x3b8c62);
  addCypress(tierGroups[5], -1.85, 0.14, -1.45, 0.92, 0x2d7a53);

  // Threshold 1 (>=3): Warm Shoji Lantern Rays
  addMesh(
    raysGroup,
    new THREE.ConeGeometry(1.5, 3.6, 8, 1, true),
    rayMaterial(0xffd98a, 0.14),
    -0.35,
    2.4,
    -0.35,
    false,
    false,
  );

  // Threshold 3 (>=6): Tranquil Misty Clouds & Fireflies
  addLowPolyCloud(crownGroup, -2.9, 3.9, -1.5, 0.75);
  addLowPolyCloud(crownGroup, 2.8, 3.5, -1.6, 0.65);
  const motes = addGoldenMotes(crownGroup, 14, 0xffd1e0);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xffb85c, 0, 8);
  hearthLight.position.set(-0.35, 1.8, 0.5);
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
      dayBg: 0xf5eff2,
      goldenBg: 0xf9e1dc,
      twilightBg: 0x231d36,
      darkBg: 0x161426,
      sunColor: 0xfff3eb,
      hemiSky: 0xffeef4,
      hemiGround: 0x5c7a66,
    },
    animate: (t, builtCount) => {
      pond.position.y = 0.14 + Math.sin(t * 1.7) * 0.02;
      petals.forEach((p, idx) => {
        const d = p.userData as { baseX: number; baseZ: number; phase: number };
        const fall = 1 - ((t * 0.24 + idx * 0.08) % 1);
        p.position.y = 0.35 + fall * 2.4;
        p.position.x = d.baseX + Math.sin(t * 1.4 + d.phase) * 0.35;
        p.rotation.x = t * 1.8 + d.phase;
        p.rotation.z = t * 1.2;
      });
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.22;
      });
      hearthLight.intensity = builtCount >= 3 ? 2.5 : 0;
    },
  };
}

/* ============================================================================
 * 6. SATURDAY — CANYON AQUEDUCT (Triple-Arch Viaduct & Cascading Waterfall)
 * ============================================================================ */
function buildAqueduct(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const sandstone = matte(0xf0d5b4);
  const terracotta = matte(0xd67c54);
  const mesaDark = matte(0xb85e3c);
  const turquoise = matte(0x28a8bd, 0.4, 0.1);
  const bannerMat = matte(toneColor(tones, 4, 0xdf563b));

  createFloatingIslandBase(islandGroup, 0xe8bd94, 0xbf6845, 0xd48e66, 3.35, 1.75);
  addBlueprintBox(blueprintGroup, 3.8, 2.2, 1.1, 0, 1.3, -0.4, 0xdf563b);

  // Tier 1: Turquoise Oasis Pool Basin & Desert Agave Plants
  addCyl(tierGroups[0], 1.4, 1.25, 0.14, 7, turquoise, 0.25, 0.16, 1.2);
  addCyl(tierGroups[0], 1.56, 1.52, 0.12, 7, sandstone, 0.25, 0.1, 1.2);
  addCypress(tierGroups[0], -1.65, 0.14, 1.35, 0.72, 0x4b9479);
  addCypress(tierGroups[0], 1.85, 0.14, 1.15, 0.85, 0x3b856b);

  // Tier 2: Monumental Triple-Arch Sandstone Viaduct Piers
  for (const px of [-1.8, -0.6, 0.6, 1.8]) {
    addBox(tierGroups[1], 0.44, 1.88, 0.88, sandstone, px, 1.06, -0.55);
    addBox(tierGroups[1], 0.52, 0.16, 0.96, terracotta, px, 0.22, -0.55);
  }
  addBox(tierGroups[1], 4.25, 0.42, 0.92, sandstone, 0, 2.15, -0.55);

  // Tier 3: Upper Aqueduct Water Channel & Side Walls
  addBox(tierGroups[2], 4.35, 0.18, 0.18, terracotta, 0, 2.45, -0.16);
  addBox(tierGroups[2], 4.35, 0.18, 0.18, terracotta, 0, 2.45, -0.94);
  addBox(tierGroups[2], 4.28, 0.12, 0.62, turquoise, 0, 2.42, -0.55);

  // Tier 4: Mesa Watch-Gate Archway & Stepped Staircase
  addBox(tierGroups[3], 0.36, 1.32, 0.36, sandstone, -1.65, 3.05, -0.92);
  addBox(tierGroups[3], 0.36, 1.32, 0.36, sandstone, -1.65, 3.05, -0.18);
  addBox(tierGroups[3], 0.46, 0.32, 1.25, terracotta, -1.65, 3.78, -0.55);
  addStairs(tierGroups[3], 7, 0.56, 2.1, 1.7, sandstone, -1.85, 0.14, 0.58, 0);

  // Tier 5: Animated Cascading Turquoise Waterfall + Rising Mist Cubes!
  const waterStrips: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const strip = addBox(
      tierGroups[4],
      0.52,
      0.38,
      0.16,
      turquoise,
      0.15,
      2.2 - i * 0.38,
      0.25 + i * 0.14,
    );
    strip.userData = { idx: i };
    waterStrips.push(strip);
  }
  const mistPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const m = addMesh(
      tierGroups[4],
      new THREE.DodecahedronGeometry(0.16, 0),
      matte(0xdff7fa, 0.95, 0),
      0.15 + (i - 2) * 0.22,
      0.26,
      1.05,
      false,
      false,
    );
    m.userData = { idx: i };
    mistPuffs.push(m);
  }
  // Hanging woven desert banners between viaduct arches
  addBox(tierGroups[4], 0.26, 0.72, 0.05, bannerMat, -1.2, 1.55, -0.1);
  addBox(tierGroups[4], 0.26, 0.72, 0.05, matte(toneColor(tones, 0, 0xe49b23)), 1.2, 1.55, -0.1);

  // Tier 6: Sundial Summit Pavilion + Flickering Desert Campfire
  addCyl(tierGroups[5], 0.65, 0.72, 0.24, 6, sandstone, 1.55, 2.62, -0.55);
  addCone(tierGroups[5], 0.45, 0.92, 3, mesaDark, 1.55, 3.16, -0.55);
  // Warm desert campfire by the oasis
  const fireFlame = addMesh(
    tierGroups[5],
    new THREE.OctahedronGeometry(0.18, 0),
    emissiveGlow(0xff8c38, 1.6),
    1.65,
    0.35,
    1.55,
  );
  addCyl(tierGroups[5], 0.24, 0.26, 0.1, 6, mesaDark, 1.65, 0.16, 1.55);

  // Threshold 1 (>=3): Golden Diagonal Canyon Sun-Shafts!
  const shaft1 = addMesh(
    raysGroup,
    new THREE.ConeGeometry(1.3, 4.2, 8, 1, true),
    rayMaterial(0xffd282, 0.17),
    -0.4,
    2.5,
    0.2,
    false,
    false,
  );
  shaft1.rotation.z = -0.35;
  const shaft2 = addMesh(
    raysGroup,
    new THREE.ConeGeometry(0.9, 3.6, 6, 1, true),
    rayMaterial(0xffb866, 0.13),
    0.9,
    2.3,
    0.1,
    false,
    false,
  );
  shaft2.rotation.z = -0.35;

  // Threshold 3 (>=6): Warm Desert Clouds & Floating Embers
  addLowPolyCloud(crownGroup, -2.8, 4.1, -1.5, 0.8, 0xfff0df);
  const motes = addGoldenMotes(crownGroup, 14, 0xffbe66);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0xff9e44, 0, 8);
  hearthLight.position.set(1.2, 1.5, 1.4);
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
      dayBg: 0xfaf0e4,
      goldenBg: 0xf7d2b5,
      twilightBg: 0x291c2d,
      darkBg: 0x1c1421,
      sunColor: 0xffe9c2,
      hemiSky: 0xfff0dc,
      hemiGround: 0xb36446,
    },
    animate: (t, builtCount) => {
      waterStrips.forEach((w, i) => {
        const flow = (t * 1.45 + i / 6) % 1;
        w.position.y = 2.32 - flow * 2.1;
        w.position.z = -0.05 + flow * 1.1;
        w.scale.y = 0.75 + Math.sin(flow * Math.PI) * 0.5;
      });
      mistPuffs.forEach((m, i) => {
        const cycle = (t * 0.8 + i * 0.2) % 1;
        m.position.y = 0.22 + cycle * 0.52;
        m.scale.setScalar((1 - cycle) * 1.15);
      });
      fireFlame.scale.set(1, 1 + Math.sin(t * 7.5) * 0.22, 1);
      fireFlame.rotation.y = t * 2.4;
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.25;
      });
      hearthLight.intensity = builtCount >= 3 ? 2.4 + Math.sin(t * 6) * 0.25 : 0;
    },
  };
}

/* ============================================================================
 * 7. SUNDAY — FLOATING SKY BELFRY (Cloud Spire, Swinging Bell & Sky Islets)
 * ============================================================================ */
function buildBelfry(tones: MaterialTone[]): BuiltStructureScene {
  const root = new THREE.Group();
  const islandGroup = new THREE.Group();
  const blueprintGroup = new THREE.Group();
  const tierGroups = Array.from({ length: 6 }, () => new THREE.Group());
  const raysGroup = new THREE.Group();
  const crownGroup = new THREE.Group();
  root.add(islandGroup, blueprintGroup, ...tierGroups, raysGroup, crownGroup);

  const ivory = matte(0xf7f4ec);
  const cobalt = matte(toneColor(tones, 5, 0x3464dc));
  const brass = matte(0xe8b038, 0.38, 0.62);
  const stoneTrim = matte(0xd9d2c5);

  // Steep inverted floating cloud-spire rock!
  createFloatingIslandBase(islandGroup, 0xeae5db, 0x9aa4b8, 0xc9d0de, 2.75, 2.25);
  addBlueprintBox(blueprintGroup, 1.8, 3.8, 1.8, 0, 2.0, 0, 0x3464dc);

  // Tier 1: Sky Plaza & Four Carved Corner Obelisks
  addBox(tierGroups[0], 2.55, 0.26, 2.55, ivory, 0, 0.24, 0);
  for (const [ox, oz] of [
    [-1.12, -1.12],
    [1.12, -1.12],
    [-1.12, 1.12],
    [1.12, 1.12],
  ]) {
    addBox(tierGroups[0], 0.24, 0.56, 0.24, stoneTrim, ox, 0.62, oz);
    addCone(
      tierGroups[0],
      0.16,
      0.26,
      4,
      matte(toneColor(tones, 0, 0x3464dc)),
      ox,
      1.02,
      oz,
    ).rotation.y = Math.PI / 4;
  }

  // Tier 2: Open Four-Arch Belfry Base & Glowing Central Crystal Pedestal
  for (const [px, pz] of [
    [-0.68, -0.68],
    [0.68, -0.68],
    [-0.68, 0.68],
    [0.68, 0.68],
  ]) {
    addBox(tierGroups[1], 0.26, 1.55, 0.26, ivory, px, 1.14, pz);
  }
  addBox(tierGroups[1], 1.72, 0.22, 1.72, stoneTrim, 0, 1.98, 0);
  const crystal = addMesh(
    tierGroups[1],
    new THREE.OctahedronGeometry(0.24, 0),
    emissiveGlow(0x70d6ff, 1.4),
    0,
    0.95,
    0,
  );

  // Tier 3: Spiraling Floating Steps Wrapping Around the Tower
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 1.45;
    const step = addBox(
      tierGroups[2],
      0.52,
      0.12,
      0.28,
      ivory,
      Math.cos(a) * 1.38,
      0.45 + i * 0.22,
      Math.sin(a) * 1.38,
    );
    step.rotation.y = -a;
  }

  // Tier 4: Upper Arched Bell Chamber
  for (const [px, pz] of [
    [-0.56, -0.56],
    [0.56, -0.56],
    [-0.56, 0.56],
    [0.56, 0.56],
  ]) {
    addBox(tierGroups[3], 0.22, 1.35, 0.22, ivory, px, 2.74, pz);
  }
  addBox(tierGroups[3], 1.48, 0.2, 1.48, stoneTrim, 0, 3.48, 0);

  // Tier 5: Swinging Golden Brass Bell + Expanding Chime Halo Ring!
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 3.36, 0);
  addCyl(bellPivot, 0.04, 0.04, 0.35, 4, stoneTrim, 0, -0.18, 0);
  addCyl(bellPivot, 0.18, 0.36, 0.52, 7, brass, 0, -0.52, 0);
  addMesh(
    bellPivot,
    new THREE.OctahedronGeometry(0.1, 0),
    emissiveGlow(0xffe082, 1.3),
    0,
    -0.82,
    0,
  );
  tierGroups[4].add(bellPivot);
  const chimeRing = addMesh(
    tierGroups[4],
    new THREE.TorusGeometry(0.7, 0.03, 5, 16),
    rayMaterial(0xffe082, 0.32),
    0,
    2.75,
    0,
    false,
    false,
  );
  chimeRing.rotation.x = Math.PI / 2;

  // Tier 6: Tall Folded Cobalt Spire Roof & Spinning Weather Vane
  const spire = addCone(tierGroups[5], 1.12, 1.65, 4, cobalt, 0, 4.4, 0);
  spire.rotation.y = Math.PI / 4;
  const vane = new THREE.Group();
  vane.position.set(0, 5.38, 0);
  addCyl(vane, 0.025, 0.03, 0.42, 4, brass, 0, -0.1, 0);
  addBox(vane, 0.55, 0.06, 0.04, brass, 0, 0.08, 0);
  tierGroups[5].add(vane);

  // Threshold 1 (>=3): Ascending Celestial Light Pillars
  addMesh(
    raysGroup,
    new THREE.CylinderGeometry(0.32, 0.92, 4.6, 8, 1, true),
    rayMaterial(0xa8d8ff, 0.16),
    0,
    2.5,
    0,
    false,
    false,
  );

  // Threshold 3 (>=6): Orbiting Miniature Floating Cypress Rocklets & Cloud Ring!
  const isletsOrbit = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const islet = new THREE.Group();
    islet.position.set(Math.cos(a) * 3.1, 1.4 + i * 0.75, Math.sin(a) * 3.1);
    addCone(islet, 0.42, 0.65, 5, matte(0x9aa4b8), 0, -0.32, 0).rotation.x = Math.PI;
    addCyl(islet, 0.44, 0.4, 0.14, 5, matte(0x70a87b), 0, 0.05, 0);
    addCypress(islet, 0, 0.1, 0, 0.58, 0x3b8c62);
    isletsOrbit.add(islet);
  }
  crownGroup.add(isletsOrbit);
  addLowPolyCloud(crownGroup, -2.8, 0.6, 1.8, 0.95);
  addLowPolyCloud(crownGroup, 2.9, 0.2, -1.6, 0.85);
  addLowPolyCloud(crownGroup, 0.4, -0.6, 2.7, 0.75);
  const motes = addGoldenMotes(crownGroup, 16, 0xffe08a);

  const lanternMeshes = createSkyLanterns(root);
  const hearthLight = new THREE.PointLight(0x88c8ff, 0, 8);
  hearthLight.position.set(0, 1.6, 0);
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
      dayBg: 0xeaf1fa,
      goldenBg: 0xf7e6d8,
      twilightBg: 0x1a223d,
      darkBg: 0x11172b,
      sunColor: 0xfff8eb,
      hemiSky: 0xe6f2ff,
      hemiGround: 0x7385a6,
    },
    animate: (t, builtCount) => {
      crystal.rotation.y = t * 1.1;
      crystal.position.y = 0.95 + Math.sin(t * 2.2) * 0.08;
      bellPivot.rotation.z = Math.sin(t * 2.1) * 0.28;
      const ringPulse = (t * 0.65) % 1;
      chimeRing.scale.setScalar(0.6 + ringPulse * 1.4);
      (chimeRing.material as THREE.MeshBasicMaterial).opacity = (1 - ringPulse) * 0.34;
      vane.rotation.y = Math.sin(t * 0.9) * 0.7;
      isletsOrbit.rotation.y = t * 0.22;
      motes.forEach((m) => {
        const d = m.userData as { baseY: number; phase: number; speed: number };
        m.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * 0.26;
      });
      hearthLight.intensity = builtCount >= 3 ? 2.4 : 0;
    },
  };
}

export function buildStructureScene(
  structureId: TaskStructureId,
  pieceTones: MaterialTone[],
): BuiltStructureScene {
  switch (structureId) {
    case 'lighthouse':
      return buildLighthouse(pieceTones);
    case 'windmill':
      return buildWindmill(pieceTones);
    case 'observatory':
      return buildObservatory(pieceTones);
    case 'pagoda':
      return buildPagoda(pieceTones);
    case 'aqueduct':
      return buildAqueduct(pieceTones);
    case 'belfry':
      return buildBelfry(pieceTones);
    case 'sanctuary':
    default:
      return buildSanctuary(pieceTones);
  }
}
