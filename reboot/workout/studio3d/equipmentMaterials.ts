import * as THREE from 'three';
import { createSmoothRoundedBox, emissiveGlow, smoothMat } from '@/reboot/studio3d/sculptKit';

export type EquipmentMaterials = {
  steelMat: THREE.MeshStandardMaterial;
  steelDarkMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  knurlMat: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
  padBolsterMat: THREE.MeshStandardMaterial;
  stitchMat: THREE.MeshStandardMaterial;
  plateCoralMat: THREE.MeshStandardMaterial;
  plateDarkMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  screenGlowMat: THREE.MeshStandardMaterial;
  matFloorMat: THREE.MeshStandardMaterial;
  matTrimMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  cableMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
  swissBallMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  towelMat: THREE.MeshStandardMaterial;
  foamRollerMat: THREE.MeshStandardMaterial;
  turfMat: THREE.MeshStandardMaterial;
  turfLineMat: THREE.MeshStandardMaterial;
  coneMat: THREE.MeshStandardMaterial;
  hurdleMat: THREE.MeshStandardMaterial;
  ladderMat: THREE.MeshStandardMaterial;
  corkMat: THREE.MeshStandardMaterial;
  sandbagMat: THREE.MeshStandardMaterial;
};

const SOFT_MATERIALS = [
  'padMat',
  'padBolsterMat',
  'stitchMat',
  'matFloorMat',
  'matTrimMat',
  'bandMat',
  'swissBallMat',
  'foamRollerMat',
  'turfMat',
  'turfLineMat',
  'ladderMat',
  'corkMat',
  'sandbagMat',
] as const;

export function createEquipmentMaterials(isDarkTheme: boolean): EquipmentMaterials {
  const materials = {
    steelMat: smoothMat('#364059', 0.38, 0.62),
    steelDarkMat: smoothMat('#202638', 0.44, 0.52),
    rubberMat: smoothMat('#1A1F2E', 0.85, 0.05),
    chromeMat: smoothMat('#DEE5F0', 0.18, 0.88),
    knurlMat: smoothMat('#8E98AD', 0.5, 0.66),
    padMat: smoothMat('#242C40', 0.66, 0.08),
    padBolsterMat: smoothMat('#161B29', 0.76, 0.05),
    stitchMat: smoothMat('#E2563B', 0.56, 0.12),
    plateCoralMat: smoothMat('#DA4F35', 0.52, 0.16),
    plateDarkMat: smoothMat('#272F44', 0.58, 0.2),
    ropeMat: smoothMat('#1E2433', 0.88, 0.04),
    brassMat: smoothMat('#DAAA5B', 0.3, 0.78),
    screenGlowMat: emissiveGlow('#6CE0C8', 0.78, 0.25),
    matFloorMat: smoothMat(isDarkTheme ? '#2B4D41' : '#3F7D63', 0.88, 0.02),
    matTrimMat: smoothMat(isDarkTheme ? '#3D6B5B' : '#5AA080', 0.84, 0.03),
    woodMat: smoothMat('#C69564', 0.7, 0.04),
    cableMat: smoothMat('#DCE3EE', 0.24, 0.8),
    bandMat: smoothMat('#E85A3F', 0.68, 0.06),
    swissBallMat: smoothMat('#2B7E96', 0.42, 0.08),
    wallMat: smoothMat(isDarkTheme ? '#262E46' : '#343D5A', 0.88, 0.04),
    towelMat: smoothMat(isDarkTheme ? '#A9C6D6' : '#7FAEC4', 0.95, 0),
    foamRollerMat: smoothMat('#267668', 0.82, 0.04),
    turfMat: smoothMat(isDarkTheme ? '#1D3B32' : '#265242', 0.92, 0.02),
    turfLineMat: smoothMat(isDarkTheme ? '#DCE6E2' : '#F3EFE6', 0.78, 0.04),
    coneMat: smoothMat('#F26B2E', 0.48, 0.08),
    hurdleMat: smoothMat('#F0B429', 0.44, 0.12),
    ladderMat: smoothMat('#F4C531', 0.6, 0.04),
    corkMat: smoothMat('#B8895A', 0.86, 0.02),
    sandbagMat: smoothMat('#3A3F4B', 0.9, 0.04),
  };
  // Padding gives a little under the body; the clipping check allows it more overlap than steel.
  for (const name of SOFT_MATERIALS) materials[name].userData.soft = true;
  // Pull floor-level athletic turf & line overlays cleanly in front of the studio plinth
  materials.turfMat.polygonOffset = true;
  materials.turfMat.polygonOffsetFactor = -2;
  materials.turfMat.polygonOffsetUnits = -2;
  for (const material of [materials.turfLineMat, materials.ladderMat]) {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -4;
    material.polygonOffsetUnits = -4;
  }
  return materials;
}

export function setLinePts(line: THREE.Line, pts: THREE.Vector3[]) {
  const arr = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    arr[i * 3] = pts[i].x;
    arr[i * 3 + 1] = pts[i].y;
    arr[i * 3 + 2] = pts[i].z;
  }
  line.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  line.geometry.attributes.position.needsUpdate = true;
}

export function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Calibrated Olympic competition bumper plate using smooth LatheGeometry.
 * Axis runs along local X.
 */
export function buildBumperPlate(
  outerR: number,
  thickness: number,
  bodyMat: THREE.Material,
  hubMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const ht = thickness / 2;
  const bevel = Math.min(0.011, ht * 0.42);
  const rimW = outerR * 0.18;
  const dishDepth = ht * 0.54;

  const pts = [
    new THREE.Vector2(0.032, -ht * 0.68),
    new THREE.Vector2(outerR * 0.46, -dishDepth),
    new THREE.Vector2(outerR - rimW, -dishDepth),
    new THREE.Vector2(outerR - rimW * 0.35, -ht),
    new THREE.Vector2(outerR - bevel, -ht),
    new THREE.Vector2(outerR, -ht + bevel),
    new THREE.Vector2(outerR, ht - bevel),
    new THREE.Vector2(outerR - bevel, ht),
    new THREE.Vector2(outerR - rimW * 0.35, ht),
    new THREE.Vector2(outerR - rimW, dishDepth),
    new THREE.Vector2(outerR * 0.46, dishDepth),
    new THREE.Vector2(0.032, ht * 0.68),
  ];

  const plateGeo = new THREE.LatheGeometry(pts, 26);
  plateGeo.rotateZ(Math.PI / 2);
  plateGeo.computeVertexNormals();
  addPart(g, plateGeo, bodyMat);

  const hubGeo = new THREE.CylinderGeometry(outerR * 0.34, outerR * 0.34, thickness * 0.72, 18);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, hubMat, 0, 0, 0, 0, 0, 0, false, true);

  return g;
}

/**
 * Grooved commercial cable pulley sheave housed in a U-clevis bracket.
 */
export function buildPulleyWheel(
  radius: number,
  steelMat: THREE.Material,
  wheelMat: THREE.Material,
  chromeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(radius * 0.32, -0.013),
    new THREE.Vector2(radius, -0.013),
    new THREE.Vector2(radius * 0.84, 0),
    new THREE.Vector2(radius, 0.013),
    new THREE.Vector2(radius * 0.32, 0.013),
  ];
  const wheelGeo = new THREE.LatheGeometry(pts, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  wheelGeo.computeVertexNormals();
  addPart(g, wheelGeo, wheelMat);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.036, 12);
  hubGeo.rotateZ(Math.PI / 2);
  addPart(g, hubGeo, chromeMat, 0, 0, 0, 0, 0, 0, false, false);

  for (const sx of [-0.021, 0.021]) {
    addPart(
      g,
      createSmoothRoundedBox(0.011, radius * 1.9, radius * 1.32, 0.002, 2),
      steelMat,
      sx,
      0,
      0,
    );
  }
  return g;
}

/**
 * Plush commercial upholstered leatherette gym pad with recessed backing board
 * and athletic coral perimeter piping.
 */
export function buildUpholsteredPad(
  w: number,
  h: number,
  d: number,
  padMat: THREE.Material,
  bolsterMat: THREE.Material,
  stitchMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  addPart(
    g,
    createSmoothRoundedBox(w, h * 0.74, d, Math.min(w, h, d) * 0.28, 3),
    padMat,
    0,
    h * 0.14,
    0,
  );
  addPart(
    g,
    createSmoothRoundedBox(w * 0.94, h * 0.32, d * 0.96, 0.008, 2),
    bolsterMat,
    0,
    -h * 0.3,
    0,
  );
  addPart(
    g,
    createSmoothRoundedBox(w * 1.006, h * 0.085, d * 0.965, 0.003, 2),
    stitchMat,
    0,
    -h * 0.13,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  return g;
}
