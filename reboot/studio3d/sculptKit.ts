import * as THREE from 'three';

/**
 * Shared procedural low-poly sculpting engine for Super Habits 3D stages.
 * Zero external assets, 100% deterministic geometry, matte flat-shaded aesthetic
 * with subtle per-face tonal & ambient-occlusion shading.
 */

/* ---------- Deterministic Hashing & Noise ---------- */

export function hash3(x: number, y: number, z: number, seed = 0): number {
  const qx = Math.round(x * 1000);
  const qy = Math.round(y * 1000);
  const qz = Math.round(z * 1000);
  let h = (qx * 374761393 + qy * 668265263 + qz * 2147483647 + seed * 1597334677) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

export function signedHash3(x: number, y: number, z: number, seed = 0): number {
  return hash3(x, y, z, seed) * 2 - 1;
}

/* ---------- Core Matte Low-Poly Materials ---------- */

export function matte(
  color: number | string,
  roughness = 0.88,
  metalness = 0.04,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    flatShading: true,
  });
}

export function smoothMat(
  color: number | string,
  roughness = 0.62,
  metalness = 0.06,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    flatShading: false,
  });
}

export function matteVertex(roughness = 0.88, metalness = 0.04): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness,
    metalness,
    flatShading: true,
  });
}

export function emissiveGlow(
  color: number | string,
  intensity = 1.15,
  roughness = 0.42,
): THREE.MeshStandardMaterial {
  const c = new THREE.Color(color);
  return new THREE.MeshStandardMaterial({
    color: c,
    emissive: c,
    emissiveIntensity: intensity,
    roughness,
    metalness: 0.04,
    flatShading: true,
  });
}

/* ---------- Per-Face Painterly Vertex Shading & Crevice AO ---------- */

export type FacetShadeOptions = {
  /** Subtle per-triangle deterministic luminance jitter (default 0.035) */
  jitter?: number;
  /** Darkening near local bounding-box bottom for grounded crevice AO (default 0.09) */
  aoBottom?: number;
  /** Subtle warm highlight on upward-facing facets (default 0.055) */
  topLift?: number;
  /** Cool subtle darkening on downward-facing facets (default 0.07) */
  bottomCool?: number;
  /** Optional deterministic seed */
  seed?: number;
};

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();
const _col = new THREE.Color();
const _warmTint = new THREE.Color(0xfff4e0);
const _coolTint = new THREE.Color(0x28385c);

/**
 * Converts a BufferGeometry to crisp non-indexed flat facets and bakes subtle
 * artistic per-face color variation + vertical AO + warm/cool directional bias.
 * Pair with `matteVertex()`.
 */
export function shadeGeometry(
  source: THREE.BufferGeometry,
  baseColor: number | string,
  opts: FacetShadeOptions = {},
): THREE.BufferGeometry {
  const { jitter = 0.032, aoBottom = 0.085, topLift = 0.05, bottomCool = 0.065, seed = 11 } = opts;

  const geo = source.index ? source.toNonIndexed() : source.clone();
  if (source !== geo) {
    source.dispose();
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const base = new THREE.Color(baseColor);

  const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
  const maxY = geo.boundingBox ? geo.boundingBox.max.y : 1;
  const spanY = Math.max(1e-4, maxY - minY);

  for (let i = 0; i < count; i += 3) {
    _a.fromBufferAttribute(pos, i);
    _b.fromBufferAttribute(pos, i + 1);
    _c.fromBufferAttribute(pos, i + 2);

    _ab.subVectors(_b, _a);
    _ac.subVectors(_c, _a);
    _n.crossVectors(_ab, _ac).normalize();

    const cx = (_a.x + _b.x + _c.x) / 3;
    const cy = (_a.y + _b.y + _c.y) / 3;
    const cz = (_a.z + _b.z + _c.z) / 3;

    const h01 = Math.max(0, Math.min(1, (cy - minY) / spanY));
    const faceRand = signedHash3(cx, cy, cz, seed);

    _col.copy(base);

    // Subtle vertical crevice AO near bottom
    if (aoBottom > 0) {
      const ao = 1 - aoBottom * Math.pow(1 - h01, 1.8);
      _col.multiplyScalar(ao);
    }

    // Warm sunlit lift on upward facets, subtle cool bounce on undersides
    if (_n.y > 0.15 && topLift > 0) {
      _col.lerp(_warmTint, _n.y * topLift);
    } else if (_n.y < -0.15 && bottomCool > 0) {
      _col.lerp(_coolTint, -_n.y * bottomCool);
    }

    // Subtle chiseled micro-variation per facet
    if (jitter > 0) {
      _col.multiplyScalar(1 + faceRand * jitter);
    }

    for (let k = 0; k < 3; k++) {
      const idx = (i + k) * 3;
      colors[idx] = Math.min(1, Math.max(0, _col.r));
      colors[idx + 1] = Math.min(1, Math.max(0, _col.g));
      colors[idx + 2] = Math.min(1, Math.max(0, _col.b));
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/* ---------- Watertight Deterministic Displacement ---------- */

/**
 * Displaces vertices smoothly without cracking seams by hashing quantized
 * pre-displacement coordinates. Ideal for sculpted rocks, foliage, and clouds.
 */
export function displaceWatertight(
  geo: THREE.BufferGeometry,
  opts: {
    ampX?: number;
    ampY?: number;
    ampZ?: number;
    radialAmp?: number;
    seed?: number;
    /** Optional y-range mask: return 0..1 weight for displacement at vertex (x,y,z) */
    mask?: (x: number, y: number, z: number) => number;
  },
): THREE.BufferGeometry {
  const { ampX = 0, ampY = 0, ampZ = 0, radialAmp = 0, seed = 7, mask } = opts;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w = mask ? mask(x, y, z) : 1;
    if (w === 0) continue;

    let nx = x + signedHash3(x, y, z, seed + 1) * ampX * w;
    const ny = y + signedHash3(x, y, z, seed + 2) * ampY * w;
    let nz = z + signedHash3(x, y, z, seed + 3) * ampZ * w;

    if (radialAmp !== 0) {
      const rLen = Math.hypot(x, z);
      if (rLen > 1e-4) {
        const dr = signedHash3(x, y, z, seed + 4) * radialAmp * w;
        nx += (x / rLen) * dr;
        nz += (z / rLen) * dr;
      }
    }
    pos.setXYZ(i, nx, ny, nz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ---------- Multi-Section Organic & Architectural Loft Generator ---------- */

export type LoftRing = {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  /** Optional angle-dependent radius multiplier or { rMul, dy } */
  shape?: (angle: number) => number | { rMul?: number; dy?: number };
};

/**
 * Builds a clean, watertight, flat-shaded low-poly lofted mesh from an ordered
 * stack of elliptical/sculpted cross-section rings (from bottom y to top y).
 * Perfect for organic anatomy, curved roofs, hulls, trunks, and vessels.
 */
export function loftProfile(
  rings: LoftRing[],
  radialSegs: number,
  opts: { capBottom?: boolean; capTop?: boolean; angleOffset?: number } = {},
): THREE.BufferGeometry {
  const { capBottom = true, capTop = true, angleOffset = 0 } = opts;
  const ringPts: THREE.Vector3[][] = [];

  for (const ring of rings) {
    const pts: THREE.Vector3[] = [];
    const ox = ring.ox ?? 0;
    const oz = ring.oz ?? 0;
    for (let s = 0; s < radialSegs; s++) {
      const a = angleOffset + (s / radialSegs) * Math.PI * 2;
      let rMul = 1;
      let dy = 0;
      if (ring.shape) {
        const res = ring.shape(a);
        if (typeof res === 'number') {
          rMul = res;
        } else {
          rMul = res.rMul ?? 1;
          dy = res.dy ?? 0;
        }
      }
      const x = ox + Math.sin(a) * ring.rx * rMul;
      const z = oz + Math.cos(a) * ring.rz * rMul;
      pts.push(new THREE.Vector3(x, ring.y + dy, z));
    }
    ringPts.push(pts);
  }

  const positions: number[] = [];
  const pushTri = (p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3) => {
    positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
  };

  // Side quads between adjacent rings (counter-clockwise outward)
  for (let r = 0; r < ringPts.length - 1; r++) {
    const lower = ringPts[r];
    const upper = ringPts[r + 1];
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      const a = lower[s];
      const b = lower[sNext];
      const c = upper[sNext];
      const d = upper[s];
      pushTri(a, b, c);
      pushTri(a, c, d);
    }
  }

  // Bottom cap (facing -Y)
  if (capBottom && ringPts.length > 0) {
    const first = ringPts[0];
    const center = new THREE.Vector3(rings[0].ox ?? 0, rings[0].y, rings[0].oz ?? 0);
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      pushTri(center, first[sNext], first[s]);
    }
  }

  // Top cap (facing +Y)
  if (capTop && ringPts.length > 0) {
    const lastIdx = ringPts.length - 1;
    const last = ringPts[lastIdx];
    const center = new THREE.Vector3(
      rings[lastIdx].ox ?? 0,
      rings[lastIdx].y,
      rings[lastIdx].oz ?? 0,
    );
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      pushTri(center, last[s], last[sNext]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/* ---------- Chamfered / Beveled Extruded Primitives ---------- */

/**
 * Creates a crisp chamfered box (beveled edges catch key & rim light like sculpted stone/upholstery).
 * Centered at origin (0, 0, 0), matching BoxGeometry dimensions.
 */
export function createBeveledBox(
  w: number,
  h: number,
  d: number,
  bevel = Math.min(w, h, d) * 0.12,
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.32, h * 0.32, d * 0.32);
  const hw = w / 2 - b;
  const hh = h / 2 - b;
  const depth = Math.max(0.002, d - b * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - b);
  shape.lineTo(hw, -hh - b);
  shape.lineTo(hw + b, -hh);
  shape.lineTo(hw + b, hh);
  shape.lineTo(hw, hh + b);
  shape.lineTo(-hw, hh + b);
  shape.lineTo(-hw - b, hh);
  shape.lineTo(-hw - b, -hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: b > 0.001,
    bevelThickness: b,
    bevelSize: b * 0.01,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a true pierced architectural archway wall (semicircular, pointed Gothic/Monument Valley,
 * or chamfered lintel) centered at x=0, bottom at y=0, centered along z=0.
 */
export function createArchWall(opts: {
  width: number;
  height: number;
  depth: number;
  archWidth: number;
  archHeight: number;
  style?: 'round' | 'pointed' | 'chamfer';
  bevel?: number;
  curveSegs?: number;
}): THREE.BufferGeometry {
  const {
    width,
    height,
    depth,
    archWidth,
    archHeight,
    style = 'round',
    bevel = 0.025,
    curveSegs = 8,
  } = opts;

  const hw = width / 2;
  const ahw = Math.min(archWidth / 2, hw - 0.06);
  const maxAh = Math.min(archHeight, height - 0.08);

  const shape = new THREE.Shape();
  // Outer bottom-left -> up left -> across top -> down right -> bottom-right -> around arch opening
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, height);
  shape.lineTo(hw, height);
  shape.lineTo(hw, 0);
  shape.lineTo(ahw, 0);

  if (style === 'pointed') {
    const springY = Math.max(0.05, maxAh - ahw * 1.12);
    shape.lineTo(ahw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = ahw * (1 - t);
      const archCurve = Math.sin(t * Math.PI * 0.5);
      const y = springY + (maxAh - springY) * Math.pow(archCurve, 0.85);
      shape.lineTo(x, y);
    }
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = -ahw * t;
      const archCurve = Math.sin((1 - t) * Math.PI * 0.5);
      const y = springY + (maxAh - springY) * Math.pow(archCurve, 0.85);
      shape.lineTo(x, y);
    }
    shape.lineTo(-ahw, 0);
  } else if (style === 'chamfer') {
    const cham = Math.min(ahw * 0.55, maxAh * 0.35);
    shape.lineTo(ahw, maxAh - cham);
    shape.lineTo(ahw - cham, maxAh);
    shape.lineTo(-ahw + cham, maxAh);
    shape.lineTo(-ahw, maxAh - cham);
    shape.lineTo(-ahw, 0);
  } else {
    // Classic semicircular Roman / Monument Valley arch
    const r = Math.min(ahw, maxAh * 0.85);
    const springY = Math.max(0.04, maxAh - r);
    shape.lineTo(ahw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const a = (i / curveSegs) * Math.PI;
      const x = Math.cos(a) * ahw;
      const y = springY + Math.sin(a) * r;
      shape.lineTo(x, y);
    }
    shape.lineTo(-ahw, 0);
  }
  shape.closePath();

  const b = Math.min(bevel, depth * 0.25);
  const innerDepth = Math.max(0.01, depth - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b * 0.55,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- Soft-Fading Volumetric Light Beam (Zero Harsh Edges) ---------- */

/**
 * Builds an additive-blended open cone/frustum whose vertex colors fade smoothly
 * to black (= 0 additive light) at both the emitter origin and the far dissipation edge.
 * Eliminates harsh clipped polygons on lighthouse beams, sun-rays, and starbeams.
 */
export function createVolumetricBeam(opts: {
  topRadius: number;
  bottomRadius: number;
  height: number;
  radialSegs?: number;
  heightSegs?: number;
  color: number | string;
  opacity?: number;
  fadeTop?: boolean;
  fadeBottom?: boolean;
}): { geometry: THREE.BufferGeometry; material: THREE.MeshBasicMaterial } {
  const {
    topRadius,
    bottomRadius,
    height,
    radialSegs = 12,
    heightSegs = 7,
    color,
    opacity = 0.22,
    fadeTop = true,
    fadeBottom = true,
  } = opts;

  const geo = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    height,
    radialSegs,
    heightSegs,
    true,
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(color);

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // t = 0 at top (+h/2), 1 at bottom (-h/2)
    const t = Math.max(0, Math.min(1, (height / 2 - y) / height));
    let falloff = 1;
    if (fadeTop) {
      // Silky ramp-in at emitter origin (eliminates harsh top cutoffs)
      falloff *= Math.pow(Math.min(1, t / 0.3), 1.65);
    }
    if (fadeBottom) {
      // Smooth atmospheric dissipation long before cone rim
      falloff *= Math.pow(Math.max(0, 1 - t), 2.55);
    }
    colors[i * 3] = base.r * falloff;
    colors[i * 3 + 1] = base.g * falloff;
    colors[i * 3 + 2] = base.b * falloff;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  return { geometry: geo, material: mat };
}

/* ---------- Atmospheric Gradient Sky / Studio Backdrop Dome ---------- */

export type GradientDomeHandle = {
  mesh: THREE.Mesh;
  setColors: (top: THREE.Color, horizon: THREE.Color, bottom: THREE.Color) => void;
};

/**
 * Large inverted sphere with smooth vertical 3-stop gradient.
 * Gives dioramas & the workout studio subtle atmospheric depth without noise.
 */
export function createGradientDome(
  topHex: number | string,
  horizonHex: number | string,
  bottomHex: number | string,
  radius = 48,
): GradientDomeHandle {
  const geo = new THREE.SphereGeometry(radius, 18, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const tmp = new THREE.Color();
  const update = (top: THREE.Color, horizon: THREE.Color, bottom: THREE.Color) => {
    const colAttr = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / radius; // -1..+1
      if (ny >= 0) {
        const t = Math.pow(Math.min(1, ny * 1.45), 0.78);
        tmp.copy(horizon).lerp(top, t);
      } else {
        const t = Math.pow(Math.min(1, -ny * 1.6), 0.85);
        tmp.copy(horizon).lerp(bottom, t);
      }
      colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colAttr.needsUpdate = true;
  };

  update(new THREE.Color(topHex), new THREE.Color(horizonHex), new THREE.Color(bottomHex));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, setColors: update };
}

/* ---------- Smooth-Shaded Realistic Sculpting Primitives ---------- */

export type SmoothLoftRing = {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  shape?: (
    angle: number,
  ) => number | { rMul?: number; rxMul?: number; rzMul?: number; dy?: number };
};

/**
 * Builds a watertight, indexed, smooth-normal organic BufferGeometry with
 * seamless 360° shared-vertex wrap (zero vertical seam line).
 * Designed for realistic human anatomy, muscles, shoes, and ergonomic gym gear.
 */
export function loftSmoothProfile(
  rings: SmoothLoftRing[],
  radialSegs = 20,
  opts: { capBottom?: boolean; capTop?: boolean; angleOffset?: number } = {},
): THREE.BufferGeometry {
  const { capBottom = true, capTop = true, angleOffset = 0 } = opts;
  const ringCount = rings.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const ox = ring.ox ?? 0;
    const oz = ring.oz ?? 0;
    for (let s = 0; s < radialSegs; s++) {
      const a = angleOffset + (s / radialSegs) * Math.PI * 2;
      let rxMul = 1;
      let rzMul = 1;
      let dy = 0;
      if (ring.shape) {
        const res = ring.shape(a);
        if (typeof res === 'number') {
          rxMul = res;
          rzMul = res;
        } else {
          const baseMul = res.rMul ?? 1;
          rxMul = baseMul * (res.rxMul ?? 1);
          rzMul = baseMul * (res.rzMul ?? 1);
          dy = res.dy ?? 0;
        }
      }
      positions.push(
        ox + Math.sin(a) * ring.rx * rxMul,
        ring.y + dy,
        oz + Math.cos(a) * ring.rz * rzMul,
      );
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    const rowA = r * radialSegs;
    const rowB = (r + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      const a = rowA + s;
      const b = rowA + sNext;
      const c = rowB + sNext;
      const d = rowB + s;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (capBottom && ringCount > 0) {
    const cIdx = positions.length / 3;
    positions.push(rings[0].ox ?? 0, rings[0].y, rings[0].oz ?? 0);
    // Duplicate bottom ring vertices so flat cap normals never bend the smooth side-wall normals
    const ringCopyStart = positions.length / 3;
    for (let s = 0; s < radialSegs; s++) {
      const src = s * 3;
      positions.push(positions[src], positions[src + 1], positions[src + 2]);
    }
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      indices.push(cIdx, ringCopyStart + sNext, ringCopyStart + s);
    }
  }

  if (capTop && ringCount > 0) {
    const lastRow = (ringCount - 1) * radialSegs;
    const cIdx = positions.length / 3;
    const last = rings[ringCount - 1];
    positions.push(last.ox ?? 0, last.y, last.oz ?? 0);
    // Duplicate top ring vertices so flat cap normals never bend the smooth side-wall normals
    const ringCopyStart = positions.length / 3;
    for (let s = 0; s < radialSegs; s++) {
      const src = (lastRow + s) * 3;
      positions.push(positions[src], positions[src + 1], positions[src + 2]);
    }
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      indices.push(cIdx, ringCopyStart + s, ringCopyStart + sNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth tube swept along a 3D Catmull-Rom curve — ideal for ergonomic handlebars,
 * braided cable ropes, hydraulic hoses, and sculpted jump ropes.
 */
export function createCurveTube(
  points: THREE.Vector3[],
  radius: number,
  tubularSegments = 16,
  radialSegments = 8,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth rounded-bevel box (centered at origin) for plush gym upholstery & sleek housings.
 */
export function createSmoothRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = Math.min(w, h, d) * 0.22,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const depth = Math.max(0.004, d - r * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: r > 0.002,
    bevelThickness: r,
    bevelSize: r * 0.015,
    bevelSegments,
    curveSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Carved projecting archivolt rim molding following a semicircular or pointed arch curve.
 * Centered at x=0, bottom at y=0, depth centered on z=0.
 */
export function createArchMolding(opts: {
  archWidth: number;
  archHeight: number;
  rimWidth: number;
  depth: number;
  style?: 'round' | 'pointed';
  curveSegs?: number;
}): THREE.BufferGeometry {
  const { archWidth, archHeight, rimWidth, depth, style = 'round', curveSegs = 10 } = opts;
  const ihw = archWidth / 2;
  const ohw = ihw + rimWidth;
  const shape = new THREE.Shape();

  if (style === 'pointed') {
    const springY = Math.max(0.05, archHeight - ihw * 1.12);
    const outerTop = archHeight + rimWidth * 1.15;
    shape.moveTo(-ohw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = -ohw * (1 - t);
      const y = springY + (outerTop - springY) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.85);
      shape.lineTo(x, y);
    }
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = ohw * t;
      const y = springY + (outerTop - springY) * Math.pow(Math.sin((1 - t) * Math.PI * 0.5), 0.85);
      shape.lineTo(x, y);
    }
    shape.lineTo(ihw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = ihw * (1 - t);
      const y = springY + (archHeight - springY) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.85);
      shape.lineTo(x, y);
    }
    for (let i = 1; i <= curveSegs; i++) {
      const t = i / curveSegs;
      const x = -ihw * t;
      const y =
        springY + (archHeight - springY) * Math.pow(Math.sin((1 - t) * Math.PI * 0.5), 0.85);
      shape.lineTo(x, y);
    }
  } else {
    const r = Math.min(ihw, archHeight * 0.85);
    const springY = Math.max(0.04, archHeight - r);
    shape.moveTo(-ohw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const a = Math.PI - (i / curveSegs) * Math.PI;
      shape.lineTo(Math.cos(a) * ohw, springY + Math.sin(a) * (r + rimWidth));
    }
    shape.lineTo(ihw, springY);
    for (let i = 1; i <= curveSegs; i++) {
      const a = (i / curveSegs) * Math.PI;
      shape.lineTo(Math.cos(a) * ihw, springY + Math.sin(a) * r);
    }
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.014, depth * 0.14),
    bevelSize: Math.min(0.01, rimWidth * 0.12),
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}
