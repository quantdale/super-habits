import React from 'react';
import { G, Polygon } from 'react-native-svg';
import type { CultivarPalette, CultivarTier } from '@/reboot/progression/botanicalCatalog';

export const TROPICAL_SPECIES_IDS = ['monstera', 'fern', 'birdOfParadise', 'bamboo'] as const;

export type TropicalSpeciesId = (typeof TROPICAL_SPECIES_IDS)[number];

export type TropicalRenderProps = {
  step: number; // 0..20
  palette: CultivarPalette;
  cultivarTier: CultivarTier;
  isThumb: boolean;
  isHero: boolean;
};

type Point2D = readonly [number, number];

type RadiancePalette = {
  haloInner: string;
  haloOuter: string;
  motePrimary: string;
  moteBright: string;
};

const RADIANCE_BY_TIER: Record<CultivarTier, RadiancePalette> = {
  classic: {
    haloInner: '#FFF4C2',
    haloOuter: '#F5D06B',
    motePrimary: '#FFE47A',
    moteBright: '#FFFBEB',
  },
  golden: {
    haloInner: '#FFE88A',
    haloOuter: '#F2AE24',
    motePrimary: '#FFD24C',
    moteBright: '#FFF8CC',
  },
  moonlit: {
    haloInner: '#DCEEFF',
    haloOuter: '#84B2F0',
    motePrimary: '#B8DAFF',
    moteBright: '#F5FAFF',
  },
  royal: {
    haloInner: '#ECD4FF',
    haloOuter: '#A76BF2',
    motePrimary: '#FFE28A',
    moteBright: '#FAF0FF',
  },
};

function fmt(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatPoints(points: readonly Point2D[]): string {
  return points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');
}

/**
 * Maps leaf-local coordinates (u = right of midrib, v = along midrib from base to tip)
 * into the 120x120 SVG canvas, rotated clockwise by angleDeg from straight up.
 */
function transformLocalPoly(
  originX: number,
  originY: number,
  angleDeg: number,
  scaleX: number,
  scaleY: number,
  localPts: readonly Point2D[],
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const ax = sin;
  const ay = -cos;
  const rx = cos;
  const ry = sin;

  return formatPoints(
    localPts.map(([u, v]) => [
      originX + u * scaleX * rx + v * scaleY * ax,
      originY + u * scaleX * ry + v * scaleY * ay,
    ]),
  );
}

/** Fixed 315-degree top-left key light check for a leaf rotated by angleDeg. */
function isLeftHalfSunlit(angleDeg: number): boolean {
  const rad = (angleDeg * Math.PI) / 180;
  return Math.cos(rad) + Math.sin(rad) >= 0;
}

/** Builds a clean 4-vertex tapered stem/petiole polygon with width >= 2.6u. */
function buildTaperedStem(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const h0 = w0 / 2;
  const h1 = w1 / 2;
  return formatPoints([
    [x0 - nx * h0, y0 - ny * h0],
    [x0 + nx * h0, y0 + ny * h0],
    [x1 + nx * h1, y1 + ny * h1],
    [x1 - nx * h1, y1 - ny * h1],
  ]);
}

function buildDiamond(cx: number, cy: number, rx: number, ry: number): string {
  return formatPoints([
    [cx, cy - ry],
    [cx + rx, cy],
    [cx, cy + ry],
    [cx - rx, cy],
  ]);
}

function buildOctagon(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.7071;
  return formatPoints([
    [cx, cy - ry],
    [cx + rx * k, cy - ry * k],
    [cx + rx, cy],
    [cx + rx * k, cy + ry * k],
    [cx, cy + ry],
    [cx - rx * k, cy + ry * k],
    [cx - rx, cy],
    [cx - rx * k, cy - ry * k],
  ]);
}

function renderStage20RadianceHalo(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  cultivarTier: CultivarTier,
  isHero: boolean,
): React.ReactNode {
  const rad = RADIANCE_BY_TIER[cultivarTier];
  const outerOpacity = isHero ? 0.2 : 0.14;
  const innerOpacity = isHero ? 0.28 : 0.2;
  return (
    <G>
      <Polygon points={buildOctagon(cx, cy, rx, ry)} fill={rad.haloOuter} opacity={outerOpacity} />
      <Polygon
        points={buildOctagon(cx, cy, rx * 0.68, ry * 0.68)}
        fill={rad.haloInner}
        opacity={innerOpacity}
      />
    </G>
  );
}

type RadianceMote = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  bright?: boolean;
};

function renderStage20Motes(
  motes: readonly RadianceMote[],
  cultivarTier: CultivarTier,
): React.ReactNode {
  const rad = RADIANCE_BY_TIER[cultivarTier];
  return (
    <G>
      {motes.map((mote, index) => (
        <Polygon
          key={index}
          points={buildDiamond(mote.x, mote.y, mote.rx, mote.ry)}
          fill={mote.bright ? rad.moteBright : rad.motePrimary}
          opacity={mote.bright ? 0.94 : 0.84}
        />
      ))}
    </G>
  );
}

// ============================================================================
// 1. FOLDED MONSTERA (Monstera deliciosa)
//    6 tilted heart-shaped leaves with real geometric V-notch fenestrations,
//    radiating sturdy petioles, aerial prop roots, and ivory peace-spathe.
// ============================================================================

/**
 * Local-space left half of a fenestrated Monstera heart leaf.
 * Strictly decreasing v along the outer scalloped silhouette guarantees
 * clean concave V-notch splits where the background shines through.
 */
const MONSTERA_LEFT_LOCAL: readonly Point2D[] = [
  [0, 0.04],
  [0, 1.0],
  [-0.24, 0.87],
  [-0.47, 0.69],
  [-0.16, 0.59],
  [-0.56, 0.5],
  [-0.62, 0.34],
  [-0.17, 0.27],
  [-0.55, 0.19],
  [-0.42, -0.04],
  [-0.18, -0.08],
];

/** Staggered right half for natural asymmetric tropical fenestration. */
const MONSTERA_RIGHT_LOCAL: readonly Point2D[] = [
  [0, 0.04],
  [0, 1.0],
  [0.25, 0.86],
  [0.49, 0.65],
  [0.17, 0.56],
  [0.58, 0.46],
  [0.61, 0.3],
  [0.16, 0.23],
  [0.54, 0.15],
  [0.41, -0.05],
  [0.17, -0.08],
];

/** Sunlit ridge highlight facet along the upper-left lobe of hero leaves. */
const MONSTERA_HIGHLIGHT_LOCAL: readonly Point2D[] = [
  [0, 0.58],
  [0, 0.96],
  [-0.22, 0.84],
  [-0.36, 0.71],
  [-0.15, 0.61],
];

type MonsteraLeafSpec = {
  petioleEnd: Point2D;
  petioleStart: Point2D;
  angleDeg: number;
  scaleX: number;
  scaleY: number;
  depthTone: 'back' | 'mid' | 'front';
};

const MONSTERA_LEAVES: readonly MonsteraLeafSpec[] = [
  // 0: Lower-Left spreading leaf
  {
    petioleStart: [58, 81.2],
    petioleEnd: [38, 66],
    angleDeg: -76,
    scaleX: 20,
    scaleY: 22.5,
    depthTone: 'back',
  },
  // 1: Lower-Right spreading leaf
  {
    petioleStart: [62, 81.2],
    petioleEnd: [82, 66],
    angleDeg: 76,
    scaleX: 20,
    scaleY: 22.5,
    depthTone: 'back',
  },
  // 2: Mid-Left sweeping canopy leaf
  {
    petioleStart: [57.5, 81.4],
    petioleEnd: [40, 50],
    angleDeg: -50,
    scaleX: 22,
    scaleY: 25,
    depthTone: 'mid',
  },
  // 3: Mid-Right sweeping canopy leaf
  {
    petioleStart: [62.5, 81.4],
    petioleEnd: [80, 50],
    angleDeg: 50,
    scaleX: 22,
    scaleY: 25,
    depthTone: 'mid',
  },
  // 4: Upper-Left crown hero leaf
  {
    petioleStart: [58.5, 81.5],
    petioleEnd: [48, 40],
    angleDeg: -22,
    scaleX: 22.5,
    scaleY: 25.5,
    depthTone: 'front',
  },
  // 5: Upper-Right crown hero leaf
  {
    petioleStart: [61.5, 81.5],
    petioleEnd: [72, 41],
    angleDeg: 24,
    scaleX: 22.5,
    scaleY: 25.5,
    depthTone: 'front',
  },
];

const MONSTERA_SPATHE_BY_TIER: Record<
  CultivarTier,
  { light: string; mid: string; shadow: string }
> = {
  classic: { light: '#FFF9EC', mid: '#F2E7CE', shadow: '#D9C9A8' },
  golden: { light: '#FFF5D6', mid: '#F4DFAA', shadow: '#D8B978' },
  moonlit: { light: '#F4F9FF', mid: '#D9E8FA', shadow: '#AFC6E4' },
  royal: { light: '#FCF2FF', mid: '#E8D2FA', shadow: '#C4A1E0' },
};

function renderMonsteraLeaf(
  spec: MonsteraLeafSpec,
  palette: CultivarPalette,
  showFirstHalf: boolean,
  showSecondHalf: boolean,
): React.ReactNode {
  const [ox, oy] = spec.petioleEnd;
  const leftLit = isLeftHalfSunlit(spec.angleDeg);
  const brightFill = spec.depthTone === 'back' ? palette.leafPrimary : palette.leafLight;
  const shadeFill = spec.depthTone === 'front' ? palette.leafPrimary : palette.leafShadow;
  const leftFill = leftLit ? brightFill : shadeFill;
  const rightFill = leftLit ? shadeFill : brightFill;

  return (
    <G>
      {showFirstHalf ? (
        <Polygon
          points={transformLocalPoly(
            ox,
            oy,
            spec.angleDeg,
            spec.scaleX,
            spec.scaleY,
            leftLit ? MONSTERA_LEFT_LOCAL : MONSTERA_RIGHT_LOCAL,
          )}
          fill={leftLit ? leftFill : rightFill}
        />
      ) : null}
      {showSecondHalf ? (
        <Polygon
          points={transformLocalPoly(
            ox,
            oy,
            spec.angleDeg,
            spec.scaleX,
            spec.scaleY,
            leftLit ? MONSTERA_RIGHT_LOCAL : MONSTERA_LEFT_LOCAL,
          )}
          fill={leftLit ? rightFill : leftFill}
        />
      ) : null}
    </G>
  );
}

function renderMonstera({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: TropicalRenderProps): React.ReactNode {
  const spathe = MONSTERA_SPATHE_BY_TIER[cultivarTier];
  const [l0, l1, l2, l3, l4, l5] = MONSTERA_LEAVES;

  return (
    <G>
      {/* Stage 20: Cultivar-aware radiance halo behind crown */}
      {s >= 20 && !isThumb ? renderStage20RadianceHalo(60, 40, 38, 30, cultivarTier, isHero) : null}

      {/* Stages 1..3: Emerging furled rainforest shoot & twin juvenile blades */}
      {s >= 1 && s < 4 ? <Polygon points="56.5,83 63.5,83 60,67" fill={palette.leafLight} /> : null}
      {s >= 2 && s < 4 ? (
        <G>
          <Polygon points={buildTaperedStem(59, 81.4, 47, 65, 3.2, 2.8)} fill={palette.stemColor} />
          <Polygon points="47,65 36,56 44,53 51,61" fill={palette.leafLight} />
        </G>
      ) : null}
      {s === 3 ? (
        <G>
          <Polygon points={buildTaperedStem(61, 81.4, 73, 64, 3.2, 2.8)} fill={palette.stemColor} />
          <Polygon points="73,64 84,56 76,52 69,60" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Back-layer petioles (Leaves 1..4) */}
      {s >= 4 ? (
        <Polygon
          points={buildTaperedStem(
            l0.petioleStart[0],
            l0.petioleStart[1],
            l0.petioleEnd[0],
            l0.petioleEnd[1],
            3.6,
            2.8,
          )}
          fill={palette.stemColor}
        />
      ) : null}
      {s >= 6 ? (
        <Polygon
          points={buildTaperedStem(
            l1.petioleStart[0],
            l1.petioleStart[1],
            l1.petioleEnd[0],
            l1.petioleEnd[1],
            3.6,
            2.8,
          )}
          fill={palette.leafShadow}
        />
      ) : null}
      {s >= 8 ? (
        <Polygon
          points={buildTaperedStem(
            l2.petioleStart[0],
            l2.petioleStart[1],
            l2.petioleEnd[0],
            l2.petioleEnd[1],
            3.6,
            2.8,
          )}
          fill={palette.stemColor}
        />
      ) : null}
      {s >= 10 ? (
        <Polygon
          points={buildTaperedStem(
            l3.petioleStart[0],
            l3.petioleStart[1],
            l3.petioleEnd[0],
            l3.petioleEnd[1],
            3.6,
            2.8,
          )}
          fill={palette.leafShadow}
        />
      ) : null}

      {/* Leaves 1 & 2 (Lower spreading fenestrated blades: Stages 4..7) */}
      {s >= 4 ? renderMonsteraLeaf(l0, palette, true, s >= 5) : null}
      {s >= 6 ? renderMonsteraLeaf(l1, palette, true, s >= 7) : null}

      {/* Stage 7+: Left aerial prop root tucking cleanly into soil */}
      {s >= 7 ? <Polygon points="54,73 57,74 49,83 45.5,83" fill={palette.leafShadow} /> : null}

      {/* Leaves 3 & 4 (Mid sweeping fenestrated canopy: Stages 8..11) */}
      {s >= 9 ? renderMonsteraLeaf(l2, palette, true, true) : null}
      {s >= 11 ? renderMonsteraLeaf(l3, palette, true, true) : null}

      {/* Front-layer petioles (Leaves 5 & 6: Stages 12 & 14) */}
      {s >= 12 ? (
        <Polygon
          points={buildTaperedStem(
            l4.petioleStart[0],
            l4.petioleStart[1],
            l4.petioleEnd[0],
            l4.petioleEnd[1],
            3.8,
            2.9,
          )}
          fill={palette.stemColor}
        />
      ) : null}
      {s >= 14 ? (
        <G>
          <Polygon
            points={buildTaperedStem(
              l5.petioleStart[0],
              l5.petioleStart[1],
              l5.petioleEnd[0],
              l5.petioleEnd[1],
              3.8,
              2.9,
            )}
            fill={palette.leafShadow}
          />
          <Polygon points="63,74 66,73 74.5,83 71,83" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Leaves 5 & 6 (Upper hero fenestrated crown: Stages 13 & 15) */}
      {s >= 13 ? renderMonsteraLeaf(l4, palette, true, true) : null}
      {s >= 15 ? renderMonsteraLeaf(l5, palette, true, true) : null}

      {/* Basal clasped emerald sheath anchoring all petioles at (60, 83) */}
      {s >= 1 ? <Polygon points="53,83 67,83 64,74 56,74" fill={palette.stemColor} /> : null}

      {/* Stage 16: Sunlit folded midrib & top-lobe highlights (315-deg key light) */}
      {s >= 16 ? (
        <G>
          <Polygon
            points={transformLocalPoly(
              l4.petioleEnd[0],
              l4.petioleEnd[1],
              l4.angleDeg,
              l4.scaleX,
              l4.scaleY,
              MONSTERA_HIGHLIGHT_LOCAL,
            )}
            fill="#FFFFFF"
            opacity={0.18}
          />
          <Polygon
            points={transformLocalPoly(
              l2.petioleEnd[0],
              l2.petioleEnd[1],
              l2.angleDeg,
              l2.scaleX,
              l2.scaleY,
              MONSTERA_HIGHLIGHT_LOCAL,
            )}
            fill="#FFFFFF"
            opacity={0.14}
          />
          <Polygon
            points={transformLocalPoly(
              l5.petioleEnd[0],
              l5.petioleEnd[1],
              l5.angleDeg,
              l5.scaleX,
              l5.scaleY,
              MONSTERA_HIGHLIGHT_LOCAL,
            )}
            fill="#FFFFFF"
            opacity={0.16}
          />
        </G>
      ) : null}

      {/* Stage 17: Erect peace-spathe peduncle rising through center heart */}
      {s >= 17 ? (
        <Polygon points={buildTaperedStem(60, 83, 60, 44, 3.6, 2.8)} fill={palette.leafPrimary} />
      ) : null}

      {/* Stage 18: Sculpted ivory-cream hooded peace-spathe */}
      {s >= 18 ? (
        <G>
          <Polygon points="60,20 68,31 66,43 60,46 54,43 52,31" fill={spathe.shadow} />
          <Polygon points="60,20 51.5,31 53.5,43 60,46 58.2,33.5" fill={spathe.light} />
          <Polygon points="53.5,43 60,46 66.5,43 63,37.5 57,37.5" fill={spathe.mid} />
        </G>
      ) : null}

      {/* Stage 19: Golden-honey spadix spear nestled inside the ivory spathe */}
      {s >= 19 ? (
        <G>
          <Polygon
            points="60,25.5 62.7,31 62.2,40 60,41 57.8,40 57.3,31"
            fill={palette.bloomLight}
          />
          <Polygon points="60,25.5 62.7,31 62.2,40 60,41" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Stage 20: Spathe tip prism glint (always visible) + cultivar radiance motes */}
      {s >= 20 ? (
        <Polygon
          points={buildDiamond(60, 19.5, 2.1, 2.8)}
          fill={RADIANCE_BY_TIER[cultivarTier].moteBright}
        />
      ) : null}
      {s >= 20 && !isThumb
        ? renderStage20Motes(
            [
              { x: 26, y: 22, rx: 1.9, ry: 2.5, bright: true },
              { x: 94, y: 24, rx: 1.8, ry: 2.3 },
              { x: 18, y: 47, rx: 1.6, ry: 2.1 },
              { x: 101, y: 49, rx: 1.8, ry: 2.3, bright: true },
            ],
            cultivarTier,
          )
        : null}
    </G>
  );
}

// ============================================================================
// 2. EMERALD FERN (Nephrolepis exaltata)
//    Fountain cascade of 7 gracefully arching, outward-weeping feathered
//    fronds built from tapering chevron pinnae + curled chartreuse fiddleheads.
// ============================================================================

type FernFrondSpec = {
  p0: Point2D;
  p1: Point2D;
  p2: Point2D;
  pinnaeCount: number;
  maxHalfWidth: number;
  depthTone: 'back' | 'mid' | 'front';
};

const FERN_FRONDS: readonly FernFrondSpec[] = [
  // 0: Low-Left wide weeping cascade (spills wide past dish rim to x=12.5)
  {
    p0: [58, 81.4],
    p1: [32, 56],
    p2: [14, 73],
    pinnaeCount: 6,
    maxHalfWidth: 7.2,
    depthTone: 'back',
  },
  // 1: Low-Right wide weeping cascade (spills wide past dish rim to x=107.5)
  {
    p0: [62, 81.4],
    p1: [88, 56],
    p2: [106, 73],
    pinnaeCount: 6,
    maxHalfWidth: 7.2,
    depthTone: 'back',
  },
  // 2: Mid-Left arching plume
  {
    p0: [58, 81.4],
    p1: [34, 41],
    p2: [15.5, 52],
    pinnaeCount: 6,
    maxHalfWidth: 7.4,
    depthTone: 'mid',
  },
  // 3: Mid-Right arching plume
  {
    p0: [62, 81.4],
    p1: [86, 41],
    p2: [104.5, 52],
    pinnaeCount: 6,
    maxHalfWidth: 7.4,
    depthTone: 'mid',
  },
  // 4: Upper-Left fountain crest
  {
    p0: [59, 81.5],
    p1: [44, 29],
    p2: [24.5, 29],
    pinnaeCount: 5,
    maxHalfWidth: 7.2,
    depthTone: 'front',
  },
  // 5: Upper-Right fountain crest
  {
    p0: [61, 81.5],
    p1: [76, 29],
    p2: [95.5, 29],
    pinnaeCount: 5,
    maxHalfWidth: 7.2,
    depthTone: 'front',
  },
  // 6: Central tall sovereign plume
  {
    p0: [60, 81.5],
    p1: [63, 44],
    p2: [57, 15],
    pinnaeCount: 6,
    maxHalfWidth: 7.4,
    depthTone: 'front',
  },
];

function evalQuadBezier(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

function evalQuadTangent(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

/**
 * Generates sunlit (top-left facing) and shaded (bottom-right facing) serrated
 * chevron-pinnae halves along a quadratic Bezier weeping arch.
 */
function buildFernFrondHalves(spec: FernFrondSpec): {
  sunlitPoints: string;
  shadedPoints: string;
  stipePoints: string;
} {
  const { p0, p1, p2, pinnaeCount, maxHalfWidth } = spec;
  const tStart = 0.16;
  const stepT = (1 - tStart) / pinnaeCount;

  // Determine which normal (+N or -N) faces top-left key light (-0.707, -0.707) at mid-arch
  const midT = evalQuadTangent(p0, p1, p2, 0.5);
  const midN: Point2D = [-midT[1], midT[0]];
  const plusDot = midN[0] * -0.7071 + midN[1] * -0.7071;
  const sunlitSign = plusDot >= 0 ? 1 : -1;

  const buildSide = (sideSign: number): string => {
    const pts: Point2D[] = [];
    // Forward trace along the arching spine
    pts.push(evalQuadBezier(p0, p1, p2, tStart));
    for (let i = 1; i <= pinnaeCount; i += 1) {
      pts.push(evalQuadBezier(p0, p1, p2, tStart + i * stepT));
    }
    // Backward trace carving bold tapering chevron pinnae
    for (let i = pinnaeCount - 1; i >= 0; i -= 1) {
      const tA = tStart + i * stepT;
      const tB = tStart + (i + 1) * stepT;
      const tTip = tA + (tB - tA) * 0.66;
      const tShoulder = tA + (tB - tA) * 0.28;

      const normPos = (i + 0.5) / pinnaeCount;
      const env = Math.sin(Math.pow(normPos, 0.72) * Math.PI);
      const w = Math.max(3.2, maxHalfWidth * (0.3 + 0.7 * env));

      const bTip = evalQuadBezier(p0, p1, p2, tTip);
      const tanTip = evalQuadTangent(p0, p1, p2, tTip);
      const nTip: Point2D = [-tanTip[1] * sideSign, tanTip[0] * sideSign];
      pts.push([
        bTip[0] + nTip[0] * w + tanTip[0] * (w * 0.24),
        bTip[1] + nTip[1] * w + tanTip[1] * (w * 0.24),
      ]);

      const bSh = evalQuadBezier(p0, p1, p2, tShoulder);
      const tanSh = evalQuadTangent(p0, p1, p2, tShoulder);
      const nSh: Point2D = [-tanSh[1] * sideSign, tanSh[0] * sideSign];
      pts.push([bSh[0] + nSh[0] * (w * 0.54), bSh[1] + nSh[1] * (w * 0.54)]);

      if (i > 0) {
        const bNotch = evalQuadBezier(p0, p1, p2, tA);
        const tanNotch = evalQuadTangent(p0, p1, p2, tA);
        const nNotch: Point2D = [-tanNotch[1] * sideSign, tanNotch[0] * sideSign];
        pts.push([bNotch[0] + nNotch[0] * 1.4, bNotch[1] + nNotch[1] * 1.4]);
      }
    }
    return formatPoints(pts);
  };

  const stipeEnd = evalQuadBezier(p0, p1, p2, 0.24);
  return {
    sunlitPoints: buildSide(sunlitSign),
    shadedPoints: buildSide(-sunlitSign),
    stipePoints: buildTaperedStem(p0[0], p0[1], stipeEnd[0], stipeEnd[1], 3.2, 2.7),
  };
}

const FERN_FROND_GEOM = FERN_FRONDS.map((spec) => ({
  spec,
  geom: buildFernFrondHalves(spec),
}));

/** Renders a chunky origami coiled chartreuse fiddlehead (crozier spiral). */
function renderFiddlehead(
  baseX: number,
  headX: number,
  headY: number,
  curlDir: -1 | 1,
  scale: number,
  palette: CultivarPalette,
): React.ReactNode {
  const r = 4.6 * scale;
  const cx = headX + curlDir * 1.4 * scale;
  const cy = headY;
  // 6-sided coiled crozier head
  const coilPts: Point2D[] = [
    [headX - curlDir * r * 0.35, cy + r * 0.85],
    [headX - curlDir * r * 0.85, cy - r * 0.25],
    [cx - curlDir * r * 0.15, cy - r * 1.05],
    [cx + curlDir * r * 0.95, cy - r * 0.4],
    [cx + curlDir * r * 0.78, cy + r * 0.65],
    [cx - curlDir * r * 0.1, cy + r * 0.82],
  ];
  const eyeX = cx + curlDir * r * 0.14;
  const eyeY = cy + r * 0.04;

  return (
    <G>
      <Polygon
        points={buildTaperedStem(baseX, 81.5, headX, headY + r * 0.55, 3.0, 2.7)}
        fill={palette.bloomColor}
      />
      <Polygon points={formatPoints(coilPts)} fill={palette.bloomLight} />
      <Polygon
        points={buildDiamond(eyeX, eyeY, Math.max(1.6, r * 0.38), Math.max(1.6, r * 0.38))}
        fill={palette.leafShadow}
      />
    </G>
  );
}

function renderFern({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: TropicalRenderProps): React.ReactNode {
  const [f0, f1, f2, f3, f4, f5, f6] = FERN_FROND_GEOM;

  const renderFrond = (
    item: (typeof FERN_FROND_GEOM)[number],
    showShaded: boolean,
    showSunlit: boolean,
  ) => {
    const hiFill = item.spec.depthTone === 'back' ? palette.leafPrimary : palette.leafLight;
    const loFill = item.spec.depthTone === 'front' ? palette.leafPrimary : palette.leafShadow;
    return (
      <G>
        <Polygon points={item.geom.stipePoints} fill={palette.stemColor} />
        {showShaded ? <Polygon points={item.geom.shadedPoints} fill={loFill} /> : null}
        {showSunlit ? <Polygon points={item.geom.sunlitPoints} fill={hiFill} /> : null}
      </G>
    );
  };

  return (
    <G>
      {/* Stage 20: Cultivar-aware radiance halo */}
      {s >= 20 && !isThumb ? renderStage20RadianceHalo(60, 44, 42, 30, cultivarTier, isHero) : null}

      {/* Stage 1+: Basal mossy emerald fern crown */}
      {s >= 1 ? (
        <G>
          <Polygon points="50,83 70,83 66,76 54,76" fill={palette.leafShadow} />
          <Polygon points="53,83 64,83 61,74 56,75" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Stages 2..3: Early baby chartreuse croziers before full cascade unfurls */}
      {s >= 2 && s < 17 ? renderFiddlehead(58, 55, 70, -1, 0.85, palette) : null}
      {s >= 3 && s < 18 ? renderFiddlehead(62, 65, 69, 1, 0.85, palette) : null}

      {/* Back weeping tier: Fronds 1 & 2 (Stages 4..7) */}
      {s >= 4 ? renderFrond(f0, true, s >= 5) : null}
      {s >= 6 ? renderFrond(f1, true, s >= 7) : null}

      {/* Mid arching fountain tier: Fronds 3 & 4 (Stages 8..11) */}
      {s >= 8 ? renderFrond(f2, true, s >= 9) : null}
      {s >= 10 ? renderFrond(f3, true, s >= 11) : null}

      {/* Upper arching fountain crests: Fronds 5 & 6 (Stages 12..15) */}
      {s >= 12 ? renderFrond(f4, true, s >= 13) : null}
      {s >= 14 ? renderFrond(f5, true, s >= 15) : null}

      {/* Stage 16: Central tall sovereign plume (Frond 7) */}
      {s >= 16 ? renderFrond(f6, true, true) : null}

      {/* Stages 17..19: Curled bright-chartreuse fiddleheads unfurling at the center heart */}
      {s >= 17 ? renderFiddlehead(57, 51, 61, -1, 1.05, palette) : null}
      {s >= 18 ? renderFiddlehead(63, 69, 60, 1, 1.05, palette) : null}
      {s >= 19 ? (
        <G>
          {renderFiddlehead(60, 60, 48, -1, 1.15, palette)}
          {/* Sunlit chartreuse-emerald crest tip accents on top fountain arches */}
          <Polygon points="24,29 31,24 34,29" fill={palette.bloomLight} opacity={0.75} />
          <Polygon points="57,15 62,21 55,22" fill={palette.bloomLight} opacity={0.82} />
          <Polygon points="96,29 89,24 86,29" fill={palette.bloomColor} opacity={0.7} />
        </G>
      ) : null}

      {/* Stage 20: Weeping tip dew-prism shimmer (always visible) + radiance motes */}
      {s >= 20 ? (
        <G>
          <Polygon
            points={buildDiamond(15, 70, 1.8, 2.3)}
            fill={RADIANCE_BY_TIER[cultivarTier].moteBright}
          />
          <Polygon
            points={buildDiamond(105, 70, 1.8, 2.3)}
            fill={RADIANCE_BY_TIER[cultivarTier].motePrimary}
          />
        </G>
      ) : null}
      {s >= 20 && !isThumb
        ? renderStage20Motes(
            [
              { x: 34, y: 20, rx: 1.8, ry: 2.4, bright: true },
              { x: 86, y: 20, rx: 1.7, ry: 2.2 },
              { x: 18, y: 42, rx: 1.7, ry: 2.2, bright: true },
              { x: 102, y: 42, rx: 1.6, ry: 2.1 },
            ],
            cultivarTier,
          )
        : null}
    </G>
  );
}

// ============================================================================
// 3. BIRD OF PARADISE (Strelitzia reginae)
//    Tall fan of broad diagonal canoe-paddle leaves (with split wind-notches)
//    pierced by 2 razor-sharp origami avian flower crests: crimson-rimmed boat
//    spathes, blazing flame-orange plumes (#F56D25), electric cobalt tongues (#2E6BF2).
// ============================================================================

/** Elongated canoe-paddle left half with a crisp diagonal wind-split V-notch. */
const PADDLE_LEFT_LOCAL: readonly Point2D[] = [
  [0, 0],
  [0, 1.0],
  [-0.17, 0.85],
  [-0.31, 0.63],
  [-0.12, 0.55],
  [-0.34, 0.47],
  [-0.31, 0.25],
  [-0.14, 0.08],
];

/** Staggered canoe-paddle right half with crisp outer wind-notch. */
const PADDLE_RIGHT_LOCAL: readonly Point2D[] = [
  [0, 0],
  [0, 1.0],
  [0.18, 0.84],
  [0.33, 0.6],
  [0.33, 0.42],
  [0.14, 0.34],
  [0.3, 0.26],
  [0.14, 0.08],
];

type PaddleLeafSpec = {
  petioleStart: Point2D;
  bladeOrigin: Point2D;
  angleDeg: number;
  scaleX: number;
  scaleY: number;
  depthTone: 'back' | 'mid' | 'front';
};

const PADDLE_LEAVES: readonly PaddleLeafSpec[] = [
  // 0: Far-Left low sweeping canoe paddle
  {
    petioleStart: [57, 81.2],
    bladeOrigin: [37, 67],
    angleDeg: -56,
    scaleX: 22,
    scaleY: 30,
    depthTone: 'back',
  },
  // 1: Far-Right low sweeping canoe paddle
  {
    petioleStart: [63, 81.2],
    bladeOrigin: [83, 67],
    angleDeg: 56,
    scaleX: 22,
    scaleY: 30,
    depthTone: 'back',
  },
  // 2: Mid-Left tall sweeping canoe paddle
  {
    petioleStart: [58, 81.4],
    bladeOrigin: [42, 56],
    angleDeg: -36,
    scaleX: 23,
    scaleY: 36,
    depthTone: 'mid',
  },
  // 3: Mid-Right tall sweeping canoe paddle
  {
    petioleStart: [62, 81.4],
    bladeOrigin: [78, 56],
    angleDeg: 36,
    scaleX: 23,
    scaleY: 36,
    depthTone: 'mid',
  },
  // 4: Inner-Left tall upright paddle
  {
    petioleStart: [58.5, 81.5],
    bladeOrigin: [51, 52],
    angleDeg: -14,
    scaleX: 21,
    scaleY: 36,
    depthTone: 'front',
  },
  // 5: Inner-Right tall upright paddle
  {
    petioleStart: [61.5, 81.5],
    bladeOrigin: [69, 53],
    angleDeg: 15,
    scaleX: 21,
    scaleY: 35,
    depthTone: 'front',
  },
];

type BirdCrestColors = {
  spatheHull: string;
  crimsonRim: string;
  flame: string;
  flameLight: string;
  flameDeep: string;
  cobalt: string;
  cobaltLight: string;
};

const BIRD_CREST_BY_TIER: Record<CultivarTier, BirdCrestColors> = {
  classic: {
    spatheHull: '#247350',
    crimsonRim: '#C43448',
    flame: '#F56D25',
    flameLight: '#FFBD59',
    flameDeep: '#D44A14',
    cobalt: '#2E6BF2',
    cobaltLight: '#73ACFF',
  },
  golden: {
    spatheHull: '#3D7A4C',
    crimsonRim: '#C9443A',
    flame: '#F78A24',
    flameLight: '#FFE07A',
    flameDeep: '#D45B12',
    cobalt: '#2D76F0',
    cobaltLight: '#88C4FF',
  },
  moonlit: {
    spatheHull: '#3A6F7D',
    crimsonRim: '#B85482',
    flame: '#F5844C',
    flameLight: '#FFDEC0',
    flameDeep: '#CC5544',
    cobalt: '#4786F5',
    cobaltLight: '#BEDBFF',
  },
  royal: {
    spatheHull: '#3B5C6E',
    crimsonRim: '#A83882',
    flame: '#F57A2C',
    flameLight: '#FFE28A',
    flameDeep: '#BF4262',
    cobalt: '#4A5AF5',
    cobaltLight: '#B6A8FF',
  },
};

function renderPaddleLeaf(
  spec: PaddleLeafSpec,
  palette: CultivarPalette,
  showShaded: boolean,
  showSunlit: boolean,
  includePetiole: boolean,
): React.ReactNode {
  const [ox, oy] = spec.bladeOrigin;
  const leftLit = isLeftHalfSunlit(spec.angleDeg);
  const hiFill = spec.depthTone === 'back' ? palette.leafPrimary : palette.leafLight;
  const loFill = spec.depthTone === 'front' ? palette.leafPrimary : palette.leafShadow;
  const sunlitLocal = leftLit ? PADDLE_LEFT_LOCAL : PADDLE_RIGHT_LOCAL;
  const shadedLocal = leftLit ? PADDLE_RIGHT_LOCAL : PADDLE_LEFT_LOCAL;

  return (
    <G>
      {includePetiole ? (
        <Polygon
          points={buildTaperedStem(spec.petioleStart[0], spec.petioleStart[1], ox, oy, 3.8, 3.0)}
          fill={palette.stemColor}
        />
      ) : null}
      {showShaded ? (
        <Polygon
          points={transformLocalPoly(ox, oy, spec.angleDeg, spec.scaleX, spec.scaleY, shadedLocal)}
          fill={loFill}
        />
      ) : null}
      {showSunlit ? (
        <Polygon
          points={transformLocalPoly(ox, oy, spec.angleDeg, spec.scaleX, spec.scaleY, sunlitLocal)}
          fill={hiFill}
        />
      ) : null}
    </G>
  );
}

function renderBirdOfParadise({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: TropicalRenderProps): React.ReactNode {
  const crest = BIRD_CREST_BY_TIER[cultivarTier];
  const [p0, p1, p2, p3, p4, p5] = PADDLE_LEAVES;

  return (
    <G>
      {/* Stage 20: Cultivar-aware radiance halo */}
      {s >= 20 && !isThumb ? renderStage20RadianceHalo(62, 34, 40, 28, cultivarTier, isHero) : null}

      {/* Back fan paddles: Paddles 1 & 2 (Stages 4..7) */}
      {s >= 4 ? renderPaddleLeaf(p0, palette, true, s >= 5, true) : null}
      {s >= 6 ? renderPaddleLeaf(p1, palette, true, s >= 7, true) : null}

      {/* Mid tall fan paddles: Paddles 3 & 4 (Stages 8..11) */}
      {s >= 8 ? renderPaddleLeaf(p2, palette, true, s >= 9, true) : null}
      {s >= 10 ? renderPaddleLeaf(p3, palette, true, s >= 11, true) : null}

      {/* Inner upright framing paddles: Paddles 5 & 6 (Stages 12..13) */}
      {s >= 12 ? renderPaddleLeaf(p4, palette, true, true, false) : null}
      {s >= 13 ? renderPaddleLeaf(p5, palette, true, true, false) : null}

      {/* Stages 1..3: Tightly clasped Strelitzia basal fan-sheaths */}
      {s >= 1 ? <Polygon points="54,83 66,83 63,70 57,70" fill={palette.stemColor} /> : null}
      {s >= 2 && s < 12 ? (
        <Polygon points="57.5,73 62.5,73 60,54" fill={palette.leafLight} />
      ) : null}
      {s >= 3 ? (
        <G>
          <Polygon points="51,83 59,83 55,66 49,73" fill={palette.leafPrimary} />
          <Polygon points="61,83 69,83 71,73 65,66" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Stage 14..16: PRIMARY AVIAN CREST (Tall center-left crane facing left-upward) */}
      {s >= 14 ? (
        <G>
          <Polygon points={buildTaperedStem(59, 81.5, 56, 36, 4.0, 2.9)} fill={palette.stemColor} />
          {/* Horizontal crimson-rimmed boat spathe */}
          <Polygon points="63.5,38 55.5,41.5 44,37.5 39,31.5 53,34" fill={crest.spatheHull} />
          <Polygon points="62.5,35.5 53,34 39,31.5 44,28.5 57,31.5" fill={crest.crimsonRim} />
        </G>
      ) : null}
      {s >= 15 ? (
        <G>
          {/* Blazing flame-orange origami sepal plumes (#F56D25) */}
          <Polygon points="55.5,33.5 67.5,19 63,34.5" fill={crest.flameDeep} />
          <Polygon points="50.5,33 58,14.5 62.5,32.5" fill={crest.flame} />
          <Polygon points="45.5,32 50,18.5 55.5,32.5" fill={crest.flameLight} />
        </G>
      ) : null}
      {s >= 16 ? (
        <G>
          {/* Electric royal-cobalt origami tongue (#2E6BF2) */}
          <Polygon points="49,31.5 39,26 28.5,28.5 39,33.5" fill={crest.cobalt} />
          <Polygon points="49,31.5 39,26 28.5,28.5 40.5,29.8" fill={crest.cobaltLight} />
        </G>
      ) : null}

      {/* Stage 17..19: SECONDARY AVIAN CREST (Mid-right crane facing right-upward) */}
      {s >= 17 ? (
        <G>
          <Polygon
            points={buildTaperedStem(62, 81.5, 73, 44, 3.6, 2.8)}
            fill={palette.leafShadow}
          />
          {/* Horizontal crimson-rimmed boat spathe pointing right */}
          <Polygon points="66.5,45.5 73.5,48.5 84,45 88.5,39.5 76,42" fill={crest.spatheHull} />
          <Polygon points="67.5,43.5 76,42 88.5,39.5 83.5,36.5 72,39.5" fill={crest.crimsonRim} />
        </G>
      ) : null}
      {s >= 18 ? (
        <G>
          {/* Blazing flame-orange origami plumes */}
          <Polygon points="71.5,41 66,28 76,40" fill={crest.flame} />
          <Polygon points="75,40.5 74,24.5 81.5,39.5" fill={crest.flameLight} />
          <Polygon points="78,39.5 83,28.5 84.5,39" fill={crest.flameDeep} />
        </G>
      ) : null}
      {s >= 19 ? (
        <G>
          {/* Electric royal-cobalt tongue slicing right */}
          <Polygon points="79,39.5 88.5,34 98.5,36.5 88.5,41.5" fill={crest.cobalt} />
          <Polygon points="79,39.5 88.5,34 98.5,36.5 87.5,37.8" fill={crest.cobaltLight} />
        </G>
      ) : null}

      {/* Stage 20: Fiery-gold crown gleam on hero plume (always visible) + radiance motes */}
      {s >= 20 ? (
        <Polygon
          points="52.5,28.5 58,14.5 56,28"
          fill={RADIANCE_BY_TIER[cultivarTier].moteBright}
          opacity={0.82}
        />
      ) : null}
      {s >= 20 && !isThumb
        ? renderStage20Motes(
            [
              { x: 40, y: 17, rx: 1.8, ry: 2.4, bright: true },
              { x: 74, y: 17, rx: 1.9, ry: 2.5 },
              { x: 24, y: 36, rx: 1.7, ry: 2.2 },
              { x: 96, y: 27, rx: 1.8, ry: 2.3, bright: true },
            ],
            cultivarTier,
          )
        : null}
    </G>
  );
}

// ============================================================================
// 4. ZEN BAMBOO GROVE (Phyllostachys aurea)
//    5 staggered vertical hollow celadon-jade culms of stepped heights marked
//    with crisp horizontal bamboo node rings, fluttering sharp sword-blades,
//    and golden dew glints.
// ============================================================================

type BambooCulmSpec = {
  baseX: number;
  topX: number;
  baseW: number;
  topW: number;
};

/**
 * Renders a hollow celadon-jade culm from y=83 up to topY with a full-width
 * sunlit body and a >= 2.6u shaded right bevel, plus optional hollow bevel cap.
 */
function renderBambooCulm(
  culm: BambooCulmSpec,
  topY: number,
  palette: CultivarPalette,
  withHollowCap: boolean,
): React.ReactNode {
  const baseY = 83;
  const fullHeight = baseY - topY;
  const ratio = Math.min(1, fullHeight / 61);
  const actualTopX = culm.baseX + (culm.topX - culm.baseX) * ratio;
  const halfBase = culm.baseW / 2;
  const halfTop = culm.topW / 2;

  const bodyPts: Point2D[] = [
    [culm.baseX - halfBase, baseY],
    [culm.baseX + halfBase, baseY],
    [actualTopX + halfTop, topY],
    [actualTopX - halfTop, topY],
  ];

  // Ensure shaded right face is >= 2.6u wide by offsetting from slightly left of center if narrow
  const shadeBaseLeft = Math.min(culm.baseX, culm.baseX + halfBase - 2.6);
  const shadeTopLeft = Math.min(actualTopX, actualTopX + halfTop - 2.6);
  const shadePts: Point2D[] = [
    [shadeBaseLeft, baseY],
    [culm.baseX + halfBase, baseY],
    [actualTopX + halfTop, topY],
    [shadeTopLeft, topY],
  ];

  const capPts: Point2D[] = [
    [actualTopX - halfTop, topY],
    [actualTopX, topY - 2.6],
    [actualTopX + halfTop, topY],
    [actualTopX, topY + 1.4],
  ];

  return (
    <G>
      <Polygon points={formatPoints(bodyPts)} fill={palette.leafLight} />
      <Polygon points={formatPoints(shadePts)} fill={palette.stemColor} />
      {withHollowCap ? <Polygon points={formatPoints(capPts)} fill={palette.leafShadow} /> : null}
    </G>
  );
}

/** Crisp horizontal bamboo node ring (>= 2.8u tall, protruding cleanly past culm walls). */
function renderBambooNode(cx: number, cy: number, width: number, fill: string): React.ReactNode {
  const hw = width / 2;
  const hh = 1.4;
  return (
    <Polygon
      points={formatPoints([
        [cx - hw - 0.9, cy],
        [cx - hw, cy - hh],
        [cx + hw, cy - hh],
        [cx + hw + 0.9, cy],
        [cx + hw, cy + hh],
        [cx - hw, cy + hh],
      ])}
      fill={fill}
    />
  );
}

/** Sharp angled bamboo sword-blade leaf (elongated 4-point faceted lance, width >= 3.8u). */
function buildBambooBlade(
  x0: number,
  y0: number,
  angleDeg: number,
  length: number,
  width: number,
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const ax = Math.sin(rad);
  const ay = -Math.cos(rad);
  const rx = Math.cos(rad);
  const ry = Math.sin(rad);
  const midDist = length * 0.36;
  const hw = width / 2;

  return formatPoints([
    [x0, y0],
    [x0 + ax * midDist - rx * hw, y0 + ay * midDist - ry * hw],
    [x0 + ax * length, y0 + ay * length],
    [x0 + ax * midDist + rx * hw, y0 + ay * midDist + ry * hw],
  ]);
}

const BAMBOO_CULMS: readonly BambooCulmSpec[] = [
  // 0: Far-Left stepped low-mid culm
  { baseX: 42, topX: 39.5, baseW: 5.2, topW: 4.4 },
  // 1: Mid-Left tall culm
  { baseX: 51, topX: 49, baseW: 5.6, topW: 4.6 },
  // 2: Center Sovereign tallest culm
  { baseX: 60, topX: 60, baseW: 6.2, topW: 5.0 },
  // 3: Mid-Right tall culm
  { baseX: 69, topX: 71, baseW: 5.6, topW: 4.6 },
  // 4: Far-Right stepped low culm
  { baseX: 78, topX: 80.5, baseW: 5.2, topW: 4.4 },
];

function renderBamboo({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: TropicalRenderProps): React.ReactNode {
  const [c1, c2, c3, c4, c5] = BAMBOO_CULMS;
  const nodeLight = palette.bloomLight;
  const nodeMid = palette.bloomColor;

  // Center culm height grows progressively through early stages
  const centerTopY = s >= 7 ? 22 : s >= 3 ? 44 : 59;
  const midLeftTopY = s >= 8 ? 29 : 55;
  const midRightTopY = s >= 9 ? 34 : 57;

  return (
    <G>
      {/* Stage 20: Cultivar-aware radiance halo behind Zen grove */}
      {s >= 20 && !isThumb ? renderStage20RadianceHalo(60, 38, 38, 28, cultivarTier, isHero) : null}

      {/* Stage 1: Conical emerging bamboo shoot */}
      {s === 1 ? (
        <G>
          <Polygon points="55.5,83 64.5,83 60,64" fill={palette.leafLight} />
          <Polygon points="60,83 64.5,83 60,64" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Stage 10: Culm 1 (Far-Left stepped height y=44) + crisp node ring */}
      {s >= 10 ? (
        <G>
          {renderBambooCulm(c1, 44, palette, false)}
          {renderBambooNode(41.2, 63, 5.4, nodeMid)}
        </G>
      ) : null}

      {/* Stage 11: Culm 5 (Far-Right stepped height y=48) + crisp node ring */}
      {s >= 11 ? (
        <G>
          {renderBambooCulm(c5, 48, palette, false)}
          {renderBambooNode(78.8, 66, 5.4, nodeMid)}
        </G>
      ) : null}

      {/* Stage 4 & 8: Culm 2 (Mid-Left tall culm, rises y=55 -> y=29) */}
      {s >= 4 ? (
        <G>
          {renderBambooCulm(c2, midLeftTopY, palette, s >= 8)}
          {renderBambooNode(50.4, 65, 5.8, nodeLight)}
          {s >= 8 ? renderBambooNode(49.7, 46, 5.4, nodeLight) : null}
        </G>
      ) : null}

      {/* Stage 5 & 9: Culm 4 (Mid-Right tall culm, rises y=57 -> y=34) */}
      {s >= 5 ? (
        <G>
          {renderBambooCulm(c4, midRightTopY, palette, s >= 9)}
          {renderBambooNode(69.6, 67, 5.8, nodeMid)}
          {s >= 9 ? renderBambooNode(70.4, 49, 5.4, nodeMid) : null}
        </G>
      ) : null}

      {/* Stages 2, 3, 7: Culm 3 (Center Sovereign tallest culm y=59 -> 44 -> 22) */}
      {s >= 2 ? (
        <G>
          {renderBambooCulm(c3, centerTopY, palette, s >= 7)}
          {renderBambooNode(60, 68, 6.6, nodeLight)}
          {s >= 3 ? renderBambooNode(60, 52, 6.2, nodeLight) : null}
          {s >= 7 ? renderBambooNode(60, 36, 5.8, nodeLight) : null}
        </G>
      ) : null}

      {/* Stage 6: First fluttering twin sword-blades sprouting from center mid-node */}
      {s >= 6 ? (
        <G>
          <Polygon points={buildBambooBlade(57, 52, -68, 17, 4.0)} fill={palette.leafPrimary} />
          <Polygon points={buildBambooBlade(63, 52, 64, 16, 3.8)} fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Stage 12: Left lower sword-blade spray unfurling from Culm 1 */}
      {s >= 12 ? (
        <G>
          <Polygon points={buildBambooBlade(39.5, 45, -96, 22, 4.4)} fill={palette.leafShadow} />
          <Polygon points={buildBambooBlade(40, 44, -64, 20, 4.2)} fill={palette.leafLight} />
          <Polygon points={buildBambooBlade(41, 62, -108, 18, 3.8)} fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Stage 13: Right lower sword-blade spray unfurling from Culm 5 */}
      {s >= 13 ? (
        <G>
          <Polygon points={buildBambooBlade(80.5, 49, 96, 22, 4.4)} fill={palette.leafShadow} />
          <Polygon points={buildBambooBlade(80, 48, 64, 19, 4.2)} fill={palette.leafPrimary} />
          <Polygon points={buildBambooBlade(79, 65, 108, 18, 3.8)} fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Stage 14: Mid-Left fluttering sword-blade cluster from Culm 2 */}
      {s >= 14 ? (
        <G>
          <Polygon points={buildBambooBlade(49, 31, -78, 22, 4.4)} fill={palette.leafLight} />
          <Polygon points={buildBambooBlade(49.5, 29, -52, 19, 4.0)} fill={palette.leafPrimary} />
          <Polygon points={buildBambooBlade(49.5, 46, -90, 20, 4.0)} fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Stage 15: Mid-Right fluttering sword-blade cluster from Culm 4 */}
      {s >= 15 ? (
        <G>
          <Polygon points={buildBambooBlade(71, 35, 78, 22, 4.4)} fill={palette.leafPrimary} />
          <Polygon points={buildBambooBlade(70.5, 34, 52, 18, 4.0)} fill={palette.leafLight} />
          <Polygon points={buildBambooBlade(70.5, 49, 90, 20, 4.0)} fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Stage 16: Upper crown sword-blade fan (left pair) from Center Sovereign Culm 3 */}
      {s >= 16 ? (
        <G>
          <Polygon points={buildBambooBlade(58.5, 25, -72, 21, 4.4)} fill={palette.leafLight} />
          <Polygon points={buildBambooBlade(59, 23, -46, 13, 3.8)} fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Stage 17: Upper crown sword-blade fan (right pair) completing canopy crest */}
      {s >= 17 ? (
        <G>
          <Polygon points={buildBambooBlade(61.5, 25, 72, 21, 4.4)} fill={palette.leafPrimary} />
          <Polygon points={buildBambooBlade(61, 23, 46, 13, 3.8)} fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Stage 18: Twin golden dew glints alighting on outer blade tips */}
      {s >= 18 ? (
        <G>
          <Polygon points={buildDiamond(27, 26, 2.0, 2.6)} fill={palette.bloomLight} />
          <Polygon points={buildDiamond(93, 33, 2.0, 2.6)} fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Stage 19: Crown golden dew prism + sunlit upper node sheen */}
      {s >= 19 ? (
        <G>
          <Polygon points={buildDiamond(48, 17, 2.1, 2.7)} fill={palette.bloomLight} />
          <Polygon points="56.4,34.6 63.6,34.6 62.6,37.4 57.4,37.4" fill="#FFFFFF" opacity={0.42} />
        </G>
      ) : null}

      {/* Stage 20: Sovereign apex dew-star (always visible) + cultivar radiance motes */}
      {s >= 20 ? (
        <Polygon
          points={buildDiamond(60, 16.8, 2.2, 2.8)}
          fill={RADIANCE_BY_TIER[cultivarTier].moteBright}
        />
      ) : null}
      {s >= 20 && !isThumb
        ? renderStage20Motes(
            [
              { x: 22, y: 40, rx: 1.7, ry: 2.3, bright: true },
              { x: 98, y: 46, rx: 1.8, ry: 2.3 },
              { x: 75, y: 18, rx: 1.9, ry: 2.5, bright: true },
              { x: 34, y: 58, rx: 1.6, ry: 2.1 },
            ],
            cultivarTier,
          )
        : null}
    </G>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function renderTropicalSpecies(
  speciesId: 'monstera' | 'fern' | 'birdOfParadise' | 'bamboo',
  props: TropicalRenderProps,
): React.ReactNode {
  const clampedStep = Math.max(0, Math.min(20, Math.round(props.step)));
  if (clampedStep <= 0) {
    return null;
  }

  const normalizedProps: TropicalRenderProps = {
    ...props,
    step: clampedStep,
  };

  switch (speciesId) {
    case 'monstera':
      return renderMonstera(normalizedProps);
    case 'fern':
      return renderFern(normalizedProps);
    case 'birdOfParadise':
      return renderBirdOfParadise(normalizedProps);
    case 'bamboo':
      return renderBamboo(normalizedProps);
  }
}
