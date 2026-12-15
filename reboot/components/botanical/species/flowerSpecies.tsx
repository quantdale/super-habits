/* eslint-disable react-refresh/only-export-components */
/* ============================================================================
 * LIVING BOTANICAL CONSERVATORY — WING B: 8 BESPOKE 20-STAGE FLOWER SPECIES
 * Pure flat-shaded low-poly SVG renderers (`viewBox="0 0 120 120"`).
 * Root anchor: (60, 83) | Growth zone: x = 12..108, y = 14..83 | Key light: 315° TL
 * ============================================================================ */

import React from 'react';
import { G, Polygon } from 'react-native-svg';
import type { CultivarPalette, CultivarTier } from '@/reboot/progression/botanicalCatalog';

export const FLOWER_SPECIES_IDS = [
  'sunflower',
  'tulip',
  'lotus',
  'orchid',
  'marigold',
  'lavender',
  'protea',
  'hydrangea',
] as const;

export type FlowerSpeciesId = (typeof FLOWER_SPECIES_IDS)[number];

export type FlowerRenderProps = {
  step: number; // 0..20
  palette: CultivarPalette;
  cultivarTier: CultivarTier;
  isThumb: boolean;
  isHero: boolean;
};

type Point = readonly [number, number];

type DerivedTones = {
  stem: string;
  stemLight: string;
  stemShadow: string;
  leaf: string;
  leafLight: string;
  leafMid: string;
  leafShadow: string;
  bloom: string;
  bloomLight: string;
  bloomMid: string;
  bloomShadow: string;
  bloomDeep: string;
};

/* ============================================================================
 * PURE COLOR & GEOMETRY HELPERS
 * ============================================================================ */

function parseHex(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [128, 128, 128];
}

function formatHex(r: number, g: number, b: number): string {
  const toByte = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function mixHex(baseHex: string, targetHex: string, weight: number): string {
  const t = Math.max(0, Math.min(1, weight));
  const [br, bg, bb] = parseHex(baseHex);
  const [tr, tg, tb] = parseHex(targetHex);
  return formatHex(br + (tr - br) * t, bg + (tg - bg) * t, bb + (tb - bb) * t);
}

function tintAccent(baseHex: string, tier: CultivarTier): string {
  if (tier === 'golden') return mixHex(baseHex, '#FFD86B', 0.22);
  if (tier === 'moonlit') return mixHex(baseHex, '#B8D4FF', 0.24);
  if (tier === 'royal') return mixHex(baseHex, '#D6A4FF', 0.22);
  return baseHex;
}

function deriveTones(palette: CultivarPalette): DerivedTones {
  return {
    stem: palette.stemColor,
    stemLight: mixHex(palette.stemColor, palette.leafLight, 0.34),
    stemShadow: mixHex(palette.stemColor, '#132219', 0.36),
    leaf: palette.leafPrimary,
    leafLight: palette.leafLight,
    leafMid: mixHex(palette.leafPrimary, palette.leafLight, 0.48),
    leafShadow: palette.leafShadow,
    bloom: palette.bloomColor,
    bloomLight: palette.bloomLight,
    bloomMid: mixHex(palette.bloomColor, palette.bloomLight, 0.45),
    bloomShadow: mixHex(palette.bloomColor, '#261428', 0.3),
    bloomDeep: mixHex(palette.bloomColor, '#1A0D1D', 0.5),
  };
}

function roundCoord(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function pts(coords: readonly Point[]): string {
  return coords.map(([x, y]) => `${roundCoord(x)},${roundCoord(y)}`).join(' ');
}

/** Regular n-sided polygon centered at (cx, cy). */
function regularPoly(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  rotationDeg = 0,
): string {
  const points: Point[] = [];
  for (let i = 0; i < sides; i += 1) {
    const rad = ((rotationDeg + (360 / sides) * i) * Math.PI) / 180;
    points.push([cx + Math.cos(rad) * rx, cy + Math.sin(rad) * ry]);
  }
  return pts(points);
}

/** Pointed 4-vertex radial petal/bract polygon anchored near (cx, cy). */
function radialPetal(
  cx: number,
  cy: number,
  angleDeg: number,
  rInner: number,
  rOuter: number,
  halfWidth: number,
  bulgeT = 0.52,
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const px = -sin;
  const py = cos;
  const rMid = rInner + (rOuter - rInner) * bulgeT;
  return pts([
    [cx + cos * rInner, cy + sin * rInner],
    [cx + cos * rMid + px * halfWidth, cy + sin * rMid + py * halfWidth],
    [cx + cos * rOuter, cy + sin * rOuter],
    [cx + cos * rMid - px * halfWidth, cy + sin * rMid - py * halfWidth],
  ]);
}

/** Crisp 4-point diamond mote or floret centered at (cx, cy). */
function diamondPoly(cx: number, cy: number, rx: number, ry: number): string {
  return pts([
    [cx, cy - ry],
    [cx + rx, cy],
    [cx, cy + ry],
    [cx - rx, cy],
  ]);
}

/** Tapered ribbon segment between two points with width >= 2.6u. */
function segmentPoly(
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
  const hw0 = Math.max(1.3, w0 / 2);
  const hw1 = Math.max(1.3, w1 / 2);
  return pts([
    [x0 + nx * hw0, y0 + ny * hw0],
    [x1 + nx * hw1, y1 + ny * hw1],
    [x1 - nx * hw1, y1 - ny * hw1],
    [x0 - nx * hw0, y0 - ny * hw0],
  ]);
}

/** Cultivar-aware Stage 20 geometric double-octagon radiance halo + floating motes. */
function renderFinaleHalo(
  cx: number,
  cy: number,
  radius: number,
  cultivarTier: CultivarTier,
  isThumb: boolean,
  isHero: boolean,
  motes: readonly [number, number, number][],
): React.ReactNode {
  if (isThumb) return null;

  const haloConfig: Record<
    CultivarTier,
    {
      outer: string;
      inner: string;
      outerOpacity: number;
      innerOpacity: number;
      moteLight: string;
      moteAccent: string;
      royalRing?: string;
    }
  > = {
    classic: {
      outer: '#FFE59E',
      inner: '#FFF6D8',
      outerOpacity: isHero ? 0.24 : 0.2,
      innerOpacity: isHero ? 0.3 : 0.24,
      moteLight: '#FFF2B8',
      moteAccent: '#F8CA52',
    },
    golden: {
      outer: '#F6BA32',
      inner: '#FFF0A8',
      outerOpacity: isHero ? 0.28 : 0.23,
      innerOpacity: isHero ? 0.34 : 0.28,
      moteLight: '#FFF4BC',
      moteAccent: '#F7BE38',
    },
    moonlit: {
      outer: '#8CB6F8',
      inner: '#E2EFFF',
      outerOpacity: isHero ? 0.28 : 0.23,
      innerOpacity: isHero ? 0.34 : 0.28,
      moteLight: '#EEF6FF',
      moteAccent: '#9AC0FA',
    },
    royal: {
      outer: '#A96DF2',
      inner: '#FFE299',
      outerOpacity: isHero ? 0.28 : 0.23,
      innerOpacity: isHero ? 0.32 : 0.26,
      moteLight: '#FFF0BA',
      moteAccent: '#C98BFF',
      royalRing: '#F4C44E',
    },
  };

  const cfg = haloConfig[cultivarTier];
  const visibleMotes = isHero ? motes : motes.slice(0, 3);

  return (
    <G>
      <Polygon
        points={regularPoly(cx, cy, radius, radius, 8, 0)}
        fill={cfg.outer}
        opacity={cfg.outerOpacity}
      />
      <Polygon
        points={regularPoly(cx, cy, radius * 0.78, radius * 0.78, 8, 22.5)}
        fill={cfg.inner}
        opacity={cfg.innerOpacity}
      />
      {cfg.royalRing ? (
        <Polygon
          points={regularPoly(cx, cy, radius * 0.9, radius * 0.9, 8, 11.25)}
          fill={cfg.royalRing}
          opacity={0.18}
        />
      ) : null}
      {visibleMotes.map(([mx, my, r], idx) => (
        <Polygon
          key={`mote-${idx}`}
          points={diamondPoly(mx, my, Math.max(1.5, r), Math.max(1.8, r * 1.25))}
          fill={idx % 2 === 0 ? cfg.moteLight : cfg.moteAccent}
          opacity={0.92}
        />
      ))}
    </G>
  );
}

/* ============================================================================
 * 1. SUNFLOWER — Sunlit Sunflower (Helianthus annuus)
 * Thick ribbed central stalk, broad downward-drooping faceted heart leaves,
 * grand 12-ray double-layered golden sunburst around espresso-ochre seed disc.
 * ============================================================================ */

function renderSunflower(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const discDark = tintAccent('#422514', cultivarTier);
  const discMid = tintAccent('#6B3E20', cultivarTier);
  const discOchre = tintAccent('#B87628', cultivarTier);
  const discGold = tintAccent('#F2C24B', cultivarTier);

  const cx = 60;
  const cy = 36;
  const backAnglesA = [-150, -90, -30, 30, 90, 150] as const;
  const backAnglesB = [-120, -60, 0, 60, 120, 180] as const;
  const frontAnglesA = [-135, -75, -15, 45, 105, 165] as const;
  const frontAnglesB = [-105, -45, 15, 75, 135, -165] as const;
  const stalkTopY = s >= 11 ? 37 : s >= 8 ? 49 : 65;

  const petalColor = (deg: number, isFront: boolean): string => {
    const norm = ((deg % 360) + 360) % 360;
    // Top-left quadrant (~180..290 in SVG screen angles where -90 is up, 180 is left)
    const isTopLeft = norm >= 180 && norm <= 290;
    const isBottomRight = norm >= 10 && norm <= 115;
    if (isFront) {
      if (isTopLeft) return t.bloomLight;
      if (isBottomRight) return t.bloom;
      return t.bloomMid;
    }
    if (isTopLeft) return t.bloom;
    if (isBottomRight) return t.bloomShadow;
    return mixHex(t.bloom, t.bloomShadow, 0.45);
  };

  return (
    <G>
      {/* Step 20: Grand Finale radiance halo behind the sunburst */}
      {s >= 20
        ? renderFinaleHalo(cx, cy, 29, cultivarTier, isThumb, isHero, [
            [24, 20, 2.2],
            [96, 22, 2.0],
            [22, 46, 1.8],
            [98, 45, 1.9],
          ])
        : null}

      {/* Step 1: Striped teardrop sunflower seed nestled at soil anchor */}
      {s >= 1 && s < 4 ? (
        <G>
          <Polygon points="60,77.5 63.4,81.2 60,83 56.6,81.2" fill={discDark} />
          <Polygon points="60,77.5 57.4,81.2 60,83" fill={discOchre} />
        </G>
      ) : null}

      {/* Step 2: Thick pale-green hypocotyl sprout lifting out of soil */}
      {s >= 2 && s < 4 ? (
        <Polygon points="57.4,83 62.6,83 61.8,73 58.2,73" fill={t.leafLight} />
      ) : null}

      {/* Step 3: Twin plump oval cotyledons spreading at the base */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,75.5 49,71.5 47.5,75.5 57.5,78" fill={t.leafLight} />
          <Polygon points="61,75.5 71,71.5 72.5,75.5 62.5,78" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 4, 8, 11: Thick continuous ribbed central stalk rising cleanly */}
      {s >= 4 ? (
        <G>
          <Polygon points={`56.4,83 60,83 60,${stalkTopY} 57.2,${stalkTopY}`} fill={t.stemLight} />
          <Polygon points={`60,83 63.6,83 62.8,${stalkTopY} 60,${stalkTopY}`} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 5: Lower-left broad heart leaf upper sunlit lobe */}
      {s >= 5 ? <Polygon points="57.5,69 44,62 31,66 37,74 56.5,73" fill={t.leafLight} /> : null}

      {/* Step 6: Lower-left drooping heart leaf lower tip & deep crease */}
      {s >= 6 ? <Polygon points="31,66 23,77 36,80 49,74 56.5,73" fill={t.leaf} /> : null}

      {/* Step 7: Lower-right broad downward-drooping faceted heart leaf */}
      {s >= 7 ? (
        <G>
          <Polygon points="62.5,68 77,61 90,66 82,74 63.5,72.5" fill={t.leaf} />
          <Polygon points="90,66 97,77 83,80 71,74 63.5,72.5" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 9: Mid-left drooping heart leaf */}
      {s >= 9 ? (
        <G>
          <Polygon points="57.5,56 45,49 32,54 39,62 57,60" fill={t.leafLight} />
          <Polygon points="32,54 27,64 40,65 57,60" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 10: Mid-right drooping heart leaf */}
      {s >= 10 ? (
        <G>
          <Polygon points="62.5,55 75,48 88,53 80,61 63,59" fill={t.leafMid} />
          <Polygon points="88,53 93,63 79,64 63,59" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 11: Upper-left collar bract leaf */}
      {s >= 11 ? <Polygon points="58,46 45,42 42,47 57.5,49.5" fill={t.leafLight} /> : null}

      {/* Step 12: Wide ribbed emerald sepal calyx cup + upper-right collar leaf */}
      {s >= 12 ? (
        <G>
          <Polygon points="62,46 75,42 78,47 62.5,49.5" fill={t.leafShadow} />
          <Polygon points="48,39 60,33 72,39 67,46 53,46" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Closed sculpted sunflower bud dome (golden tip peeking out) */}
      {s >= 13 && s < 15 ? (
        <G>
          <Polygon points="60,25 49,35 54,43 60,41" fill={t.leaf} />
          <Polygon points="60,25 71,35 66,43 60,41" fill={t.leafShadow} />
          <Polygon points="60,24 64,30 60,33 56,30" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 15: Back-ring sunburst rays — first 6 staggered rays */}
      {s >= 15 ? (
        <G>
          {backAnglesA.map((deg) => (
            <Polygon
              key={`sf-ba-${deg}`}
              points={radialPetal(cx, cy, deg, 8, 21.5, 4.1, 0.56)}
              fill={petalColor(deg, false)}
            />
          ))}
        </G>
      ) : null}

      {/* Step 16: Back-ring sunburst rays — alternating 6 rays completing 12-ray back layer */}
      {s >= 16 ? (
        <G>
          {backAnglesB.map((deg) => (
            <Polygon
              key={`sf-bb-${deg}`}
              points={radialPetal(cx, cy, deg, 8, 21.5, 4.1, 0.56)}
              fill={petalColor(deg, false)}
            />
          ))}
        </G>
      ) : null}

      {/* Step 17: Front-ring sunlit golden petals — first 6 rays */}
      {s >= 17 ? (
        <G>
          {frontAnglesA.map((deg) => (
            <Polygon
              key={`sf-fa-${deg}`}
              points={radialPetal(cx, cy, deg, 7.5, 19.2, 3.8, 0.52)}
              fill={petalColor(deg, true)}
            />
          ))}
        </G>
      ) : null}

      {/* Step 18: Front-ring golden petals — remaining 6 rays completing double-layered sunburst */}
      {s >= 18 ? (
        <G>
          {frontAnglesB.map((deg) => (
            <Polygon
              key={`sf-fb-${deg}`}
              points={radialPetal(cx, cy, deg, 7.5, 19.2, 3.8, 0.52)}
              fill={petalColor(deg, true)}
            />
          ))}
        </G>
      ) : null}

      {/* Step 14+: Multi-faceted espresso-and-ochre geometric seed disc */}
      {s >= 14 ? (
        <G>
          <Polygon points={regularPoly(cx, cy, 9.6, 9.6, 8, 22.5)} fill={discDark} />
          <Polygon points="53,29.5 60,27 66.5,30 60,36 51.5,36" fill={discMid} />
        </G>
      ) : null}

      {/* Step 19: Geometric ochre seed ring & sunlit Fibonacci pollen facets */}
      {s >= 19 ? (
        <G>
          <Polygon points={regularPoly(cx, cy, 6.2, 6.2, 8, 0)} fill={discOchre} />
          <Polygon points="56,32 60,30 62.5,33.5 58.5,36.5 55,35" fill={discGold} />
          <Polygon points="60,36 66,36 64,41 59,42" fill={discDark} />
        </G>
      ) : null}

      {/* Step 20: Sunlit crown pollen diamond on disc center */}
      {s >= 20 ? <Polygon points={diamondPoly(58.5, 34, 2.4, 2.4)} fill={t.bloomLight} /> : null}
    </G>
  );
}

/* ============================================================================
 * 2. TULIP — Crimson Tulip (Tulipa gesneriana)
 * Sleek vertical sweeping sword-like glaucous-green basal blades hugging a
 * slender stalk (NO broad horizontal leaves!), framing a sculpted overlapping
 * 3-petal ruby-crimson chalice with a glowing warm-gold inner throat.
 * ============================================================================ */

function renderTulip(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const glaucousLight = mixHex(t.leafLight, '#8CD4B8', 0.28);
  const glaucousMid = mixHex(t.leaf, '#3B8A72', 0.25);
  const glaucousDark = mixHex(t.leafShadow, '#19473A', 0.3);
  const goldThroat = tintAccent('#F8C948', cultivarTier);
  const goldBright = tintAccent('#FFF0A6', cultivarTier);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the ruby chalice */}
      {s >= 20
        ? renderFinaleHalo(60, 32, 26, cultivarTier, isThumb, isHero, [
            [31, 20, 2.0],
            [89, 22, 2.0],
            [34, 44, 1.7],
            [86, 43, 1.8],
          ])
        : null}

      {/* Step 1: Pointed papery tulip bulb crown nestled at soil anchor */}
      {s >= 1 ? (
        <G>
          <Polygon points="60,77 64,81.5 60,83 56,81.5" fill={t.stem} />
          <Polygon points="60,77 56,81.5 60,83" fill={glaucousLight} />
        </G>
      ) : null}

      {/* Step 2: Tightly rolled vertical spear shoot piercing straight up */}
      {s >= 2 ? <Polygon points="57.6,83 62.4,83 61.4,70 58.6,70" fill={glaucousLight} /> : null}

      {/* Step 3: Vertical spear shoot lengthens and parts into twin upright tips */}
      {s >= 3 ? (
        <G>
          <Polygon points="57.2,83 60.2,83 58.8,62 56,65" fill={glaucousLight} />
          <Polygon points="59.8,83 62.8,83 64,64 61.2,61" fill={glaucousMid} />
        </G>
      ) : null}

      {/* Step 4: Left sweeping vertical sword blade hugging close to the stem */}
      {s >= 4 ? (
        <G>
          <Polygon points="57,83 52,70 46,51 51,57 58.5,81" fill={glaucousLight} />
          <Polygon points="57,83 51,57 55,66 59,83" fill={glaucousMid} />
        </G>
      ) : null}

      {/* Step 5: Right sweeping vertical sword blade rising asymmetrically taller */}
      {s >= 5 ? (
        <G>
          <Polygon points="63,83 69,68 74,47 68,55 61.5,81" fill={glaucousMid} />
          <Polygon points="63,83 68,55 72,66 65,83" fill={glaucousDark} />
        </G>
      ) : null}

      {/* Step 6 & 9: Slender upright central tulip stalk rises cleanly between blades */}
      {s >= 6 ? (
        <G>
          <Polygon
            points={`58.1,83 61.9,83 61.5,${s >= 9 ? 41 : 53} 58.5,${s >= 9 ? 41 : 53}`}
            fill={t.stemShadow}
          />
          <Polygon
            points={`58.1,83 60.8,83 60.6,${s >= 9 ? 41 : 53} 58.5,${s >= 9 ? 41 : 53}`}
            fill={t.stemLight}
          />
        </G>
      ) : null}

      {/* Step 7: Tall outer-left sweeping sword blade curving skyward */}
      {s >= 7 ? (
        <G>
          <Polygon points="55.5,83 45,67 39,40 46,52 57,81" fill={glaucousLight} />
          <Polygon points="55.5,83 46,52 50,67 57.5,83" fill={glaucousDark} />
        </G>
      ) : null}

      {/* Step 8: Tall outer-right sweeping sword blade framing the chalice */}
      {s >= 8 ? (
        <G>
          <Polygon points="64.5,83 75,67 81,42 74,54 63,81" fill={glaucousMid} />
          <Polygon points="64.5,83 74,54 78,67 66.5,83" fill={glaucousDark} />
        </G>
      ) : null}

      {/* Step 10: Foreground clasping sheath blade grounding the stem base */}
      {s >= 10 ? (
        <Polygon points="54,83 56,64 60,58 64,65 65,83" fill={glaucousMid} opacity={0.92} />
      ) : null}

      {/* Step 11: Elongated torpedo calyx receptacle forming at stem peak */}
      {s >= 11 ? (
        <Polygon points="56.5,43 60,34 63.5,43 61.8,45 58.2,45" fill={t.leafLight} />
      ) : null}

      {/* Step 12: Tight sculpted ruby tulip bud swelling skyward */}
      {s >= 12 && s < 14 ? (
        <G>
          <Polygon points="60,24 53.5,35 56.5,43 60,43" fill={t.bloomLight} />
          <Polygon points="60,24 66.5,35 63.5,43 60,43" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 13: Deep inner back chalice petal rising behind the cup */}
      {s >= 13 ? (
        <G>
          <Polygon points="60,18 51,29 54,42 60,43" fill={t.bloomShadow} />
          <Polygon points="60,18 69,29 66,42 60,43" fill={t.bloomDeep} />
        </G>
      ) : null}

      {/* Step 16: Glowing warm-gold inner throat nectar cup inside the parting chalice */}
      {s >= 16 ? (
        <G>
          <Polygon points="60,24.5 54,32 56.5,39.5 63.5,39.5 66,32" fill={goldThroat} />
          <Polygon points="60,25.5 55.5,32 58,38 60,38" fill={goldBright} />
        </G>
      ) : null}

      {/* Step 14: Left overlapping sculpted ruby chalice petal */}
      {s >= 14 ? (
        <G>
          <Polygon points="47.5,20 44.5,34 51,43 58,43 56,31" fill={t.bloomLight} />
          <Polygon points="47.5,20 56,31 58,43 51,43" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 15: Right overlapping sculpted ruby chalice petal */}
      {s >= 15 ? (
        <G>
          <Polygon points="72.5,20 64,31 62,43 69,43 75.5,34" fill={t.bloom} />
          <Polygon points="72.5,20 75.5,34 69,43 64,31" fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 17: Front central overlapping crimson chalice petal completing the 3-petal cup */}
      {s >= 17 ? (
        <G>
          <Polygon points="60,23 51.5,34 54.5,43.5 60,44" fill={t.bloomMid} />
          <Polygon points="60,23 68.5,34 65.5,43.5 60,44" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 18: Crisp top-left sunlit ruby crest facets along petal rims */}
      {s >= 18 ? (
        <G>
          <Polygon points="47.5,20 45.2,29 49.2,32 51.5,25" fill={t.bloomLight} />
          <Polygon points="60,23 54.2,31.5 57.5,34 60,28.5" fill={t.bloomLight} />
        </G>
      ) : null}

      {/* Step 19: Glowing warm-gold inner stamen spire peeking above the front petal lip */}
      {s >= 19 ? (
        <G>
          <Polygon points="60,21 62.6,25 60,28 57.4,25" fill={goldBright} />
          <Polygon points="56.8,24 58.8,27 56.5,29 54.6,26.5" fill={goldThroat} />
        </G>
      ) : null}

      {/* Step 20: Luminous gold throat diamond highlight */}
      {s >= 20 ? <Polygon points={diamondPoly(60, 23.5, 1.8, 2.2)} fill="#FFF9D6" /> : null}
    </G>
  );
}

/* ============================================================================
 * 3. LOTUS — Dew Lotus (Nelumbo nucifera)
 * Seated in a wide shallow basin (y=83), notched flat geometric lily pads
 * spreading across the rim, centered stalk lifting a wide 3-tier sacred
 * rose-pink lotus chalice around a glowing golden seed pod + cyan dewdrops.
 * ============================================================================ */

function renderLotus(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const waterShimmer = tintAccent('#62C7CE', cultivarTier);
  const dewLight = tintAccent('#D8FCFF', cultivarTier);
  const dewMid = tintAccent('#58DCF0', cultivarTier);
  const podGold = tintAccent('#F5C03E', cultivarTier);
  const podLight = tintAccent('#FFE88A', cultivarTier);
  const podDark = tintAccent('#B87B1A', cultivarTier);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the sacred lotus crown */}
      {s >= 20
        ? renderFinaleHalo(60, 38, 30, cultivarTier, isThumb, isHero, [
            [22, 24, 2.0],
            [98, 25, 2.0],
            [24, 52, 1.8],
            [96, 51, 1.8],
          ])
        : null}

      {/* Step 1: Submerged teal rhizome knot + water ripple on the shallow basin */}
      {s >= 1 ? (
        <G>
          <Polygon points="49,81.6 60,79.5 71,81.6 60,83" fill={waterShimmer} opacity={0.55} />
          <Polygon points="56,82 60,78.5 64,82 60,83" fill={t.stem} />
        </G>
      ) : null}

      {/* Step 2: Coiled young emerald shoot emerging cleanly from water surface */}
      {s >= 2 ? <Polygon points="57.6,82.5 62.4,82.5 61.5,73 58.5,73" fill={t.leafLight} /> : null}

      {/* Step 7: Elevated back-left cupped lily pad on short teal stalk */}
      {s >= 7 ? (
        <G>
          <Polygon points="44,81 47,81 40,68 37,69" fill={t.stemShadow} />
          <Polygon points="24,69 36,63 49,68 42,74 30,74" fill={t.leafLight} />
          <Polygon points="36,63 49,68 42,74 36,70" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 9: Elevated back-right cupped lily pad on short teal stalk */}
      {s >= 9 ? (
        <G>
          <Polygon points="73,81 76,81 83,69 80,68" fill={t.stemShadow} />
          <Polygon points="71,69 84,64 96,70 89,75 77,74" fill={t.leaf} />
          <Polygon points="84,64 96,70 89,75 82,71" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 8 & 10: Centered slender teal flower stalk lifting lotus chalice above pads */}
      {s >= 8 ? (
        <G>
          <Polygon
            points={`58.1,82.5 61.9,82.5 61.6,${s >= 10 ? 45 : 55} 58.4,${s >= 10 ? 45 : 55}`}
            fill={t.stemShadow}
          />
          <Polygon
            points={`58.1,82.5 60.8,82.5 60.6,${s >= 10 ? 45 : 55} 58.4,${s >= 10 ? 45 : 55}`}
            fill={t.stemLight}
          />
        </G>
      ) : null}

      {/* Step 3: First notched geometric lily pad opening flat to the left */}
      {s >= 3 ? (
        <Polygon points="36,79 46,75.5 55,78.5 51,82.5 40,82.5 44,79.5" fill={t.leafLight} />
      ) : null}

      {/* Step 4: Second notched geometric lily pad opening flat to the right */}
      {s >= 4 ? (
        <Polygon points="65,78.5 74,75.5 84,79 79,82.5 69,82.5 75,79.5" fill={t.leaf} />
      ) : null}

      {/* Step 5: Wide foreground-left notched geometric lily pad spreading across rim */}
      {s >= 5 ? (
        <G>
          <Polygon points="15,79.5 28,74 44,76.5 47,81.5 31,83 18,82" fill={t.leafLight} />
          <Polygon points="28,74 44,76.5 47,81.5 34,79.5" fill={t.leaf} />
          {/* Crisp V-notch cut along inner edge */}
          <Polygon points="44,76.5 38,79 47,81.5" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 6: Wide foreground-right notched geometric lily pad spreading across rim */}
      {s >= 6 ? (
        <G>
          <Polygon points="73,81.5 76,76.5 92,74 105,79.5 102,82 89,83" fill={t.leaf} />
          <Polygon points="92,74 105,79.5 102,82 86,79.5" fill={t.leafShadow} />
          <Polygon points="76,76.5 82,79 73,81.5" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 11: Broad geometric emerald receptacle calyx cup atop stalk */}
      {s >= 11 ? <Polygon points="51,46 60,42 69,46 64,49.5 56,49.5" fill={t.leafShadow} /> : null}

      {/* Step 12: Sculpted closed rose-pink lotus bud */}
      {s >= 12 && s < 15 ? (
        <G>
          <Polygon points="60,26 53,38 56,46 60,46" fill={t.bloomLight} />
          <Polygon points="60,26 67,38 64,46 60,46" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 13: Tier 1 outer wide-spreading horizontal lotus wings */}
      {s >= 13 ? (
        <G>
          <Polygon points="26,41 39,37 54,44 46,48.5 34,47" fill={t.bloomMid} />
          <Polygon points="94,41 81,37 66,44 74,48.5 86,47" fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 14: Tier 1 upper-outer flared back petals */}
      {s >= 14 ? (
        <G>
          <Polygon points="32,31 45,31 56,42 46,45 36,39" fill={t.bloomLight} />
          <Polygon points="88,31 75,31 64,42 74,45 84,39" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 15: Tier 2 sacred mid-cupped rose petals */}
      {s >= 15 ? (
        <G>
          <Polygon points="41,24 52,29 57,44 48,46 41,36" fill={t.bloomLight} />
          <Polygon points="79,24 68,29 63,44 72,46 79,36" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 16: Tier 2 tall central back crown petals */}
      {s >= 16 ? (
        <G>
          <Polygon points="60,18 52,29 55,42 60,42" fill={t.bloomMid} />
          <Polygon points="60,18 68,29 65,42 60,42" fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 17: Tier 3 inner delicate cupped petals cradling the seed pod */}
      {s >= 17 ? (
        <G>
          <Polygon points="48,27 56,33 57,45 50,45.5 47,37" fill={t.bloomLight} />
          <Polygon points="72,27 64,33 63,45 70,45.5 73,37" fill={t.bloomMid} />
        </G>
      ) : null}

      {/* Step 18: Glowing golden lotus seed pod + sculpted front center petal */}
      {s >= 18 ? (
        <G>
          <Polygon points="54,32 60,29.5 66,32 63.5,39.5 56.5,39.5" fill={podGold} />
          <Polygon points="54,32 60,29.5 60,34.5 55.5,34.5" fill={podLight} />
          <Polygon points="60,34.5 66,32 63.5,39.5 60,39.5" fill={podDark} />
          <Polygon points="60,33.5 53.5,41 56.5,47.5 63.5,47.5 66.5,41" fill={t.bloomLight} />
          <Polygon points="60,33.5 66.5,41 63.5,47.5 60,47.5" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 19: Sparkling cyan dewdrops on lily pads & petal rim + golden pod glow */}
      {s >= 19 ? (
        <G>
          {/* Left lily pad cyan dewdrop */}
          <Polygon points="28,74 31.2,77.2 28,80 24.8,77.2" fill={dewMid} />
          <Polygon points="28,74.2 25.4,77.2 28,78.4" fill={dewLight} />
          {/* Right lily pad cyan dewdrop */}
          <Polygon points="92,74.5 94.8,77.5 92,80 89.2,77.5" fill={dewMid} />
          {/* Lower petal rim dewdrop */}
          <Polygon points="37,43 39.8,46 37,48.6 34.2,46" fill={dewLight} />
        </G>
      ) : null}

      {/* Step 20: Luminous golden pearl atop the seed pod */}
      {s >= 20 ? <Polygon points={diamondPoly(60, 31.8, 2.2, 1.8)} fill="#FFF8D2" /> : null}
    </G>
  );
}

/* ============================================================================
 * 4. ORCHID — Moon Orchid (Phalaenopsis amabilis)
 * Two glossy low arching tongue leaves at base; single slender stem rises left,
 * curves gracefully right in an asymmetrical whip arch, stringing 5 progressively
 * sized winged diamond moth-blossoms with golden lip throats.
 * ============================================================================ */

function renderOrchidBlossom(
  cx: number,
  cy: number,
  scale: number,
  t: DerivedTones,
  lipGold: string,
  lipBright: string,
  includeLip: boolean,
  isDetailed: boolean,
  keyPrefix: string,
): React.ReactNode {
  const w = 10.5 * scale;
  const h = 8.4 * scale;
  const lipW = Math.max(1.6, 2.7 * scale);
  const lipH = Math.max(1.8, 3.3 * scale);

  return (
    <G key={keyPrefix}>
      {/* Dorsal top sepal */}
      <Polygon
        points={pts([
          [cx, cy - h * 1.06],
          [cx + w * 0.36, cy - h * 0.22],
          [cx, cy + h * 0.14],
          [cx - w * 0.36, cy - h * 0.22],
        ])}
        fill={t.bloomMid}
      />
      {/* Left broad moth wing (sunlit top-left) */}
      <Polygon
        points={pts([
          [cx - w * 0.08, cy - h * 0.12],
          [cx - w * 0.56, cy - h * 0.68],
          [cx - w * 1.04, cy - h * 0.05],
          [cx - w * 0.52, cy + h * 0.55],
        ])}
        fill={t.bloomLight}
      />
      {/* Right broad moth wing */}
      <Polygon
        points={pts([
          [cx + w * 0.08, cy - h * 0.12],
          [cx + w * 0.56, cy - h * 0.68],
          [cx + w * 1.04, cy - h * 0.05],
          [cx + w * 0.52, cy + h * 0.55],
        ])}
        fill={t.bloom}
      />
      {/* Paired lower lateral sepal cradle */}
      <Polygon
        points={pts([
          [cx - w * 0.54, cy + h * 0.56],
          [cx, cy + h * 0.12],
          [cx + w * 0.54, cy + h * 0.56],
          [cx + w * 0.16, cy + h * 0.94],
          [cx, cy + h * 0.54],
          [cx - w * 0.16, cy + h * 0.94],
        ])}
        fill={t.bloomShadow}
      />
      {/* Golden labellum lip throat */}
      {includeLip ? (
        <Polygon points={diamondPoly(cx, cy + h * 0.16, lipW, lipH)} fill={lipGold} />
      ) : null}
      {includeLip && isDetailed ? (
        <Polygon
          points={diamondPoly(
            cx - lipW * 0.15,
            cy + h * 0.06,
            Math.max(1.3, lipW * 0.55),
            Math.max(1.4, lipH * 0.55),
          )}
          fill={lipBright}
        />
      ) : null}
    </G>
  );
}

function renderOrchid(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const lipGold = tintAccent('#F2B830', cultivarTier);
  const lipBright = tintAccent('#FFF0A6', cultivarTier);
  const silverRoot = tintAccent('#B8CCC2', cultivarTier);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the cascading arch */}
      {s >= 20
        ? renderFinaleHalo(65, 34, 30, cultivarTier, isThumb, isHero, [
            [30, 22, 2.0],
            [92, 18, 2.0],
            [102, 46, 1.8],
            [28, 52, 1.7],
          ])
        : null}

      {/* Step 1: Plump orchid crown & silvery aerial root nub at soil anchor */}
      {s >= 1 ? (
        <G>
          <Polygon points="56.5,82 60,77.5 63.5,82 60,83" fill={t.leafShadow} />
          <Polygon points="53.5,81.8 58,79.5 57,83 52.5,82.8" fill={silverRoot} />
        </G>
      ) : null}

      {/* Step 2: Glossy left tongue leaf unfurling low */}
      {s >= 2 ? <Polygon points="60,80.5 47,76.5 44,80.5 58,83" fill={t.leafLight} /> : null}

      {/* Step 3: Full glossy left arching tongue leaf curving smoothly to rim */}
      {s >= 3 ? (
        <G>
          <Polygon points="59.5,80.5 44,72.5 29,76.5 34,82 57,83" fill={t.leafLight} />
          <Polygon points="29,76.5 23,82.5 36,83 56,82.5 44,77.5" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 4: Glossy right arching tongue leaf balancing the low crown */}
      {s >= 4 ? (
        <G>
          <Polygon points="60.5,80.5 76,73.5 91,77.5 85,82.5 62,83" fill={t.leaf} />
          <Polygon points="91,77.5 96,82.5 83,83 63,82.5 76,78.5" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 5: Secondary short glossy collar tongue leaf cradling center */}
      {s >= 5 ? (
        <Polygon points="60,79 48,70 43,73.5 57,81.5 73,74 68,70.5" fill={t.leafMid} />
      ) : null}

      {/* Step 6: Slender whip stem segment 1 rising up-left */}
      {s >= 6 ? <Polygon points={segmentPoly(59.5, 81, 47, 56, 3.4, 3.0)} fill={t.stem} /> : null}

      {/* Step 7: Whip stem segment 2 climbing left with node bract */}
      {s >= 7 ? (
        <G>
          <Polygon points={segmentPoly(47, 56.5, 44, 35, 3.0, 2.8)} fill={t.stemLight} />
          <Polygon points="45.5,56 49.5,53 48.2,57.5" fill={t.leafLight} />
        </G>
      ) : null}

      {/* Step 8: Whip stem segment 3 arching gracefully over the top-left */}
      {s >= 8 ? (
        <Polygon points={segmentPoly(44, 35.5, 57, 23, 2.8, 2.7)} fill={t.stemLight} />
      ) : null}

      {/* Step 9: Whip stem segment 4 sweeping rightward across the apex */}
      {s >= 9 ? <Polygon points={segmentPoly(56.5, 23, 75, 25.5, 2.7, 2.6)} fill={t.stem} /> : null}

      {/* Step 10: Whip stem segment 5 cascading down-right into a graceful whip tip */}
      {s >= 10 ? (
        <G>
          <Polygon points={segmentPoly(74.5, 25.5, 89, 36.5, 2.6, 2.6)} fill={t.stem} />
          <Polygon points={segmentPoly(88.5, 36, 97, 48.5, 2.6, 2.6)} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 11: Distal closed buds forming along the cascading tip */}
      {s >= 11 && s < 17 ? (
        <G>
          <Polygon points="89,33 93,37 89,41 85,37" fill={t.bloomShadow} />
          <Polygon points="96,45 99,48.5 96,52 93,48.5" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 12: Swelling moth-orchid buds along the main arch */}
      {s >= 12 && s < 15 ? (
        <G>
          <Polygon points="44,33 49,38 44,43 39,38" fill={t.bloomLight} />
          <Polygon points="59,20 64,25 59,30 54,25" fill={t.bloom} />
          <Polygon points="75,24 79.5,28.5 75,33 70.5,28.5" fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 13 & 14: Blossom 1 (largest hero blossom on left arch) */}
      {s >= 13
        ? renderOrchidBlossom(44, 38, 1.04, t, lipGold, lipBright, s >= 14, true, 'orch-b1')
        : null}

      {/* Step 15: Blossom 2 (large crowning apex blossom) */}
      {s >= 15
        ? renderOrchidBlossom(59, 25, 0.94, t, lipGold, lipBright, true, true, 'orch-b2')
        : null}

      {/* Step 16: Blossom 3 (medium rightward arch blossom) */}
      {s >= 16
        ? renderOrchidBlossom(75, 29, 0.82, t, lipGold, lipBright, true, false, 'orch-b3')
        : null}

      {/* Step 17: Blossom 4 (smaller cascading blossom) */}
      {s >= 17
        ? renderOrchidBlossom(88, 38.5, 0.68, t, lipGold, lipBright, true, false, 'orch-b4')
        : null}

      {/* Step 18: Blossom 5 (delicate terminal blossom completing 5-blossom cascade) */}
      {s >= 18
        ? renderOrchidBlossom(96, 49, 0.56, t, lipGold, lipBright, true, false, 'orch-b5')
        : null}

      {/* Step 19: Pearl top-left specular wing glints & glossy tongue-leaf highlight */}
      {s >= 19 ? (
        <G>
          <Polygon points="35.5,33.5 39.5,32.5 38.5,36.5 34.5,36.5" fill="#F8F4FF" />
          <Polygon points="52,21 55.5,20.2 54.8,23.8 51.4,23.5" fill="#F8F4FF" />
          <Polygon points="35,76 44,74 46,76.8 37,78.8" fill={t.leafLight} opacity={0.85} />
        </G>
      ) : null}

      {/* Step 20: Luminous golden throat diamond on the apex Moon Orchid */}
      {s >= 20 ? <Polygon points={diamondPoly(59, 26, 2.0, 2.2)} fill="#FFF8D2" /> : null}
    </G>
  );
}

/* ============================================================================
 * 5. MARIGOLD — Golden Marigold (Tagetes erecta)
 * Compact bushy branching serrated foliage mound (completely distinct from
 * Sunflower & Tulip by Stage 4!) topped by 3 staggered ruffled multi-tier
 * saffron & tangerine pom-pom blooms.
 * ============================================================================ */

function renderMarigoldPomPom(
  cx: number,
  cy: number,
  r: number,
  stageLevel: 1 | 2 | 3,
  t: DerivedTones,
  tangerine: string,
  tangerineDark: string,
  keyPrefix: string,
): React.ReactNode {
  return (
    <G key={keyPrefix}>
      {/* Outer scalloped tangerine ruffle ring */}
      <Polygon points={regularPoly(cx, cy, r, r * 0.94, 8, 12)} fill={tangerineDark} />
      <Polygon
        points={regularPoly(cx - r * 0.05, cy - r * 0.06, r * 0.94, r * 0.88, 8, 34)}
        fill={tangerine}
      />
      {stageLevel >= 2 ? (
        <G>
          {/* Mid-tier saffron ruffled rosette */}
          <Polygon
            points={regularPoly(cx - r * 0.04, cy - r * 0.08, r * 0.72, r * 0.68, 8, 0)}
            fill={t.bloom}
          />
          {/* Inner sunlit golden pom-pom dome */}
          <Polygon
            points={regularPoly(cx - r * 0.08, cy - r * 0.14, r * 0.48, r * 0.45, 6, 20)}
            fill={t.bloomMid}
          />
          <Polygon
            points={regularPoly(cx - r * 0.14, cy - r * 0.18, r * 0.28, r * 0.26, 6, 45)}
            fill={t.bloomLight}
          />
        </G>
      ) : null}
      {stageLevel >= 3 ? (
        <Polygon
          points={diamondPoly(cx - r * 0.28, cy - r * 0.3, Math.max(1.8, r * 0.2), r * 0.22)}
          fill="#FFF4BD"
        />
      ) : null}
    </G>
  );
}

function renderMarigold(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const tangerine = tintAccent('#E66A1E', cultivarTier);
  const tangerineDark = tintAccent('#B84812', cultivarTier);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the 3 staggered pom-poms */}
      {s >= 20
        ? renderFinaleHalo(60, 36, 30, cultivarTier, isThumb, isHero, [
            [24, 24, 2.0],
            [96, 24, 2.0],
            [20, 48, 1.8],
            [100, 46, 1.8],
          ])
        : null}

      {/* Step 1: Ribbed slender marigold seed nestled at soil anchor */}
      {s >= 1 ? <Polygon points="57.5,82 60,77.5 62.5,82 60,83" fill={t.stemShadow} /> : null}

      {/* Step 2: Short sturdy low-forking sprout */}
      {s >= 2 ? (
        <Polygon points="57.5,83 62.5,83 63.5,75.5 60,73 56.5,75.5" fill={t.leafLight} />
      ) : null}

      {/* Step 3: Paired low serrated seedling leaflets spreading horizontally */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,78 46,73.5 49,78.5 45,81 58,82" fill={t.leafLight} />
          <Polygon points="61,78 74,73.5 71,78.5 75,81 62,82" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 4: Compact bushy branching serrated mound established early */}
      {s >= 4 ? (
        <G>
          <Polygon points="58,82 40,70 35,77 45,82.5" fill={t.leaf} />
          <Polygon points="62,82 80,70 85,77 75,82.5" fill={t.leafShadow} />
          <Polygon points="51,79 60,67 69,79 60,82.5" fill={t.leafLight} />
        </G>
      ) : null}

      {/* Step 5: Lower-left bushy serrated foliage wing */}
      {s >= 5 ? (
        <G>
          <Polygon points="44,81 24,72 30,68 23,63 39,65 49,75" fill={t.leafLight} />
          <Polygon points="24,72 30,81 47,82 42,74" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 6: Lower-right bushy serrated foliage wing */}
      {s >= 6 ? (
        <G>
          <Polygon points="76,81 96,72 90,68 97,63 81,65 71,75" fill={t.leaf} />
          <Polygon points="96,72 90,81 73,82 78,74" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 7: Dense central emerald foliage cushion mound */}
      {s >= 7 ? (
        <G>
          <Polygon points="37,74 48,58 60,55 58,76 42,79" fill={t.leafLight} />
          <Polygon points="60,55 72,58 83,74 78,79 60,76" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 8: Three staggered branching flower stems rising out of the bushy mound */}
      {s >= 8 ? (
        <G>
          <Polygon points={segmentPoly(48, 68, 37, 48, 3.2, 2.8)} fill={t.stemLight} />
          <Polygon points={segmentPoly(60, 64, 60, 38, 3.6, 3.0)} fill={t.stem} />
          <Polygon points={segmentPoly(72, 68, 83, 47, 3.2, 2.8)} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 9: Mid-left & mid-right serrated collar foliage tufts */}
      {s >= 9 ? (
        <G>
          <Polygon points="44,63 26,56 32,53 29,49 43,54 48,61" fill={t.leafLight} />
          <Polygon points="76,63 94,56 88,53 91,49 77,54 72,61" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 10: Upper serrated foliage crown framing the 3 heads */}
      {s >= 10 ? (
        <G>
          <Polygon points="56,57 45,48 53,46 60,53" fill={t.leafLight} />
          <Polygon points="64,57 75,48 67,46 60,53" fill={t.leaf} />
        </G>
      ) : null}

      {/* Step 11: Ribbed fluted emerald calyx cups atop all 3 staggered stems */}
      {s >= 11 ? (
        <G>
          <Polygon points="32,48 37,45 42,48 39,52 35,52" fill={t.leafShadow} />
          <Polygon points="54,39 60,35 66,39 63,43.5 57,43.5" fill={t.leafShadow} />
          <Polygon points="78,47 83,44 88,47 85,51 81,51" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 12: Tight saffron-tangerine buds swelling out of all 3 calyx cups */}
      {s >= 12 && s < 14 ? (
        <G>
          <Polygon points={regularPoly(37, 44, 5.2, 5.0, 6, 15)} fill={tangerine} />
          <Polygon points={regularPoly(60, 33, 6.2, 5.8, 6, 15)} fill={t.bloom} />
          <Polygon points={regularPoly(83, 43, 5.2, 5.0, 6, 15)} fill={tangerineDark} />
        </G>
      ) : null}

      {/* Step 14, 17, 19: Left staggered pom-pom bloom (37, 43) */}
      {s >= 14
        ? renderMarigoldPomPom(
            37,
            43,
            10.8,
            s >= 19 ? 3 : s >= 17 ? 2 : 1,
            t,
            tangerine,
            tangerineDark,
            'mg-left',
          )
        : null}

      {/* Step 15, 18, 19: Right staggered pom-pom bloom (83, 41) */}
      {s >= 15
        ? renderMarigoldPomPom(
            83,
            41,
            10.6,
            s >= 19 ? 3 : s >= 18 ? 2 : 1,
            t,
            tangerine,
            tangerineDark,
            'mg-right',
          )
        : null}

      {/* Step 13, 16, 19: Hero center-high pom-pom bloom (60, 30) */}
      {s >= 13
        ? renderMarigoldPomPom(
            60,
            30,
            13.2,
            s >= 19 ? 3 : s >= 16 ? 2 : 1,
            t,
            tangerine,
            tangerineDark,
            'mg-center',
          )
        : null}

      {/* Step 20: Sparkling golden crown ruffle gem on hero marigold */}
      {s >= 20 ? <Polygon points={diamondPoly(59, 27.5, 2.3, 2.3)} fill="#FFF8CF" /> : null}
    </G>
  );
}

/* ============================================================================
 * 6. LAVENDER — Starlight Lavender (Lavandula angustifolia)
 * Dense spiky silver-sage needle-leaf cushion at the pot rim launching 5
 * staggered slender stems (3 hero spires + 2 lower buds) stacked with crisp
 * diamond-whorl violet florets.
 * ============================================================================ */

function renderLavenderWhorl(
  cx: number,
  cy: number,
  w: number,
  h: number,
  t: DerivedTones,
  litFacet: boolean,
  key: string,
): React.ReactNode {
  return (
    <G key={key}>
      <Polygon
        points={pts([
          [cx, cy - h],
          [cx + w, cy],
          [cx, cy + h],
          [cx - w, cy],
        ])}
        fill={litFacet ? t.bloomLight : t.bloom}
      />
      <Polygon
        points={pts([
          [cx, cy - h],
          [cx + w, cy],
          [cx, cy + h],
          [cx - w * 0.15, cy + h * 0.1],
        ])}
        fill={t.bloomShadow}
      />
    </G>
  );
}

function renderLavender(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const sageBright = mixHex(t.leafLight, '#B5D6C5', 0.32);
  const sageMid = mixHex(t.leaf, '#6D9E86', 0.25);
  const sageDark = mixHex(t.leafShadow, '#355A4A', 0.25);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the 5 violet spires */}
      {s >= 20
        ? renderFinaleHalo(60, 34, 28, cultivarTier, isThumb, isHero, [
            [22, 22, 2.0],
            [98, 22, 2.0],
            [40, 15, 1.8],
            [82, 17, 1.8],
          ])
        : null}

      {/* Step 7: Center hero slender wand */}
      {s >= 7 ? <Polygon points={segmentPoly(60, 74, 60, 24, 3.0, 2.6)} fill={t.stem} /> : null}

      {/* Step 8: Left & right hero splayed stems */}
      {s >= 8 ? (
        <G>
          <Polygon points={segmentPoly(54, 75, 42, 30, 2.9, 2.6)} fill={t.stemLight} />
          <Polygon points={segmentPoly(66, 75, 78, 32, 2.9, 2.6)} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 9: Two outer lower bud stems completing the 5 staggered wands */}
      {s >= 9 ? (
        <G>
          <Polygon points={segmentPoly(48, 77, 29, 44, 2.8, 2.6)} fill={t.stemLight} />
          <Polygon points={segmentPoly(72, 77, 91, 45, 2.8, 2.6)} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 1: Woody silver-sage lavender crown tuft at soil anchor */}
      {s >= 1 && s < 6 ? <Polygon points="55.5,83 60,77 64.5,83" fill={sageDark} /> : null}

      {/* Step 2: Upright silver-sage needle-shoot pair */}
      {s >= 2 && s < 6 ? (
        <G>
          <Polygon points="56.5,83 54,71.5 60.5,81" fill={sageBright} />
          <Polygon points="59.5,81 66,71.5 63.5,83" fill={sageDark} />
        </G>
      ) : null}

      {/* Step 3: Left spiky silver-sage needle fan spreading across rim */}
      {s >= 3 ? <Polygon points="54,83 41,70 48,83" fill={sageBright} /> : null}

      {/* Step 4: Right spiky silver-sage needle fan spreading across rim */}
      {s >= 4 ? <Polygon points="66,83 79,70 72,83" fill={sageDark} /> : null}

      {/* Step 5: Wide outer spiky silver-sage needle cushion hugging the pot rim */}
      {s >= 5 ? (
        <G>
          <Polygon points="47,83 28,72 39,83" fill={sageBright} />
          <Polygon points="73,83 92,72 81,83" fill={sageDark} />
        </G>
      ) : null}

      {/* Step 6: Inner overlapping needle-leaf spikes building 3D cushion depth */}
      {s >= 6 ? (
        <G>
          <Polygon points="53,83 45,64 58,82" fill={sageMid} />
          <Polygon points="57.5,83 60,62 64.5,83" fill={sageBright} />
          <Polygon points="67,83 75,64 62,82" fill={sageDark} />
        </G>
      ) : null}

      {/* Step 10: Silver-sage floral calyx bracts beneath the hero spikes */}
      {s >= 10 ? (
        <G>
          <Polygon points={diamondPoly(60, 49, 3.0, 3.4)} fill={sageMid} />
          <Polygon points={diamondPoly(45, 52, 2.7, 3.2)} fill={sageBright} />
          <Polygon points={diamondPoly(75, 53, 2.7, 3.2)} fill={sageDark} />
        </G>
      ) : null}

      {/* Step 11: Base diamond-whorl violet florets on the 3 hero spires */}
      {s >= 11 ? (
        <G>
          {renderLavenderWhorl(60, 44, 4.4, 4.4, t, s >= 18, 'lav-c1')}
          {renderLavenderWhorl(44, 46.5, 4.0, 4.0, t, s >= 18, 'lav-l1')}
          {renderLavenderWhorl(76, 47.5, 4.0, 4.0, t, s >= 18, 'lav-r1')}
        </G>
      ) : null}

      {/* Step 12: Second diamond-whorl violet tier climbing the 3 hero spires */}
      {s >= 12 ? (
        <G>
          {renderLavenderWhorl(60, 36.5, 4.2, 4.4, t, s >= 18, 'lav-c2')}
          {renderLavenderWhorl(43, 39.5, 3.8, 4.0, t, s >= 18, 'lav-l2')}
          {renderLavenderWhorl(77, 40.5, 3.8, 4.0, t, s >= 18, 'lav-r2')}
        </G>
      ) : null}

      {/* Step 13: Lower diamond whorls blooming on the 2 outer lower bud spires */}
      {s >= 13 ? (
        <G>
          <Polygon
            points={diamondPoly(30.5, 47, 3.6, 3.9)}
            fill={s >= 18 ? t.bloomLight : t.bloom}
          />
          <Polygon points={diamondPoly(89.5, 48, 3.6, 3.9)} fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 14: Third diamond-whorl violet tier climbing the 3 hero spires */}
      {s >= 14 ? (
        <G>
          {renderLavenderWhorl(60, 29, 3.9, 4.2, t, s >= 18, 'lav-c3')}
          {renderLavenderWhorl(42, 33, 3.5, 3.8, t, s >= 18, 'lav-l3')}
          {renderLavenderWhorl(78, 34, 3.5, 3.8, t, s >= 18, 'lav-r3')}
        </G>
      ) : null}

      {/* Step 15: Pointed amethyst tip-buds crowning the 2 lower outer spires */}
      {s >= 15 ? (
        <G>
          <Polygon
            points={diamondPoly(28, 40, 3.0, 4.0)}
            fill={s >= 18 ? t.bloomLight : t.bloomMid}
          />
          <Polygon points={diamondPoly(92, 41, 3.0, 4.0)} fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 16: Crowning upper whorls capping the left & right hero spires */}
      {s >= 16 ? (
        <G>
          {renderLavenderWhorl(41, 26.5, 3.0, 3.8, t, s >= 18, 'lav-l4')}
          {renderLavenderWhorl(79, 28, 3.0, 3.8, t, s >= 18, 'lav-r4')}
        </G>
      ) : null}

      {/* Step 17: Tall central hero spire crowning apex whorl */}
      {s >= 17 ? renderLavenderWhorl(60, 21.5, 3.2, 4.2, t, s >= 18, 'lav-c4') : null}

      {/* Step 19: Starlight pale-violet tip sparkles across the hero spires */}
      {s >= 19 ? (
        <G>
          <Polygon points={diamondPoly(60, 18.5, 1.8, 2.2)} fill="#F4ECFF" />
          <Polygon points={diamondPoly(41, 24, 1.6, 2.0)} fill="#EFE5FF" />
          <Polygon points={diamondPoly(79, 25.5, 1.6, 2.0)} fill={t.bloomLight} />
        </G>
      ) : null}

      {/* Step 20: Apex starlight diamond crown glint */}
      {s >= 20 ? <Polygon points={diamondPoly(60, 16.2, 1.8, 2.0)} fill="#FFF9E6" /> : null}
    </G>
  );
}

/* ============================================================================
 * 7. PROTEA — King Protea (Protea cynaroides)
 * Stout rose-wood stem clad in upward-hugging silver-green lance leaves
 * supporting one monumental spiked starburst chalice of 2 staggered rings of
 * pointed coral-crimson bracts framing a faceted ivory-cream velvet dome.
 * ============================================================================ */

function renderProtea(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const roseWood = tintAccent('#7C5252', cultivarTier);
  const roseWoodLight = tintAccent('#A67572', cultivarTier);
  const roseWoodDark = tintAccent('#523236', cultivarTier);
  const silverLeafLight = mixHex(t.leafLight, '#A2C4B4', 0.28);
  const silverLeafMid = mixHex(t.leaf, '#5D8A74', 0.22);
  const ivoryBright = tintAccent('#FFF9EE', cultivarTier);
  const ivoryMid = tintAccent('#F2E4CE', cultivarTier);
  const ivoryShadow = tintAccent('#D6C0A8', cultivarTier);

  const cx = 60;
  const cy = 36;

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the monumental chalice */}
      {s >= 20
        ? renderFinaleHalo(cx, cy, 30, cultivarTier, isThumb, isHero, [
            [22, 20, 2.1],
            [98, 21, 2.0],
            [20, 46, 1.8],
            [100, 45, 1.8],
          ])
        : null}

      {/* Step 1: Woody faceted protea seed-cone anchored at soil rim */}
      {s >= 1 ? (
        <G>
          <Polygon points="55.5,82 60,77 64.5,82 60,83" fill={roseWoodDark} />
          <Polygon points="55.5,82 60,77 60,83" fill={roseWoodLight} />
        </G>
      ) : null}

      {/* Step 2: Stout rose-wood basal shoot emerging straight upward */}
      {s >= 2 ? (
        <G>
          <Polygon points="56.2,83 60,83 60,72 56.6,72" fill={roseWoodLight} />
          <Polygon points="60,83 63.8,83 63.4,72 60,72" fill={roseWoodDark} />
        </G>
      ) : null}

      {/* Step 3: First pair of upward-hugging leathery lance leaves at base */}
      {s >= 3 ? (
        <G>
          <Polygon points="57,82 47,69 51,67 59,78" fill={silverLeafLight} />
          <Polygon points="63,82 73,69 69,67 61,78" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 4: Stout rose-wood stem climbs strongly to mid height */}
      {s >= 4 ? (
        <G>
          <Polygon points="56.5,73 60,73 60,57 56.8,57" fill={roseWoodLight} />
          <Polygon points="60,73 63.5,73 63.2,57 60,57" fill={roseWood} />
        </G>
      ) : null}

      {/* Step 5: Lower-left bold upward-pointing silver-green lance leaf */}
      {s >= 5 ? (
        <G>
          <Polygon points="57,76 41,58 46,56 58,71" fill={silverLeafLight} />
          <Polygon points="57,76 46,56 52,67 58.5,75" fill={silverLeafMid} />
        </G>
      ) : null}

      {/* Step 6: Lower-right bold upward-pointing silver-green lance leaf */}
      {s >= 6 ? (
        <G>
          <Polygon points="63,76 79,58 74,56 62,71" fill={silverLeafMid} />
          <Polygon points="63,76 74,56 68,67 61.5,75" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 7: Upper stout rose-wood stem reaches the chalice pedestal */}
      {s >= 7 ? (
        <G>
          <Polygon points="56.8,59 60,59 60,46 57.2,46" fill={roseWoodLight} />
          <Polygon points="60,59 63.2,59 62.8,46 60,46" fill={roseWoodDark} />
        </G>
      ) : null}

      {/* Step 8: Mid-left & mid-right upward-hugging lance leaves */}
      {s >= 8 ? (
        <G>
          <Polygon points="57,65 39,49 45,48 58,60" fill={silverLeafLight} />
          <Polygon points="63,65 81,49 75,48 62,60" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 9: Upper clasping collar lance leaves cradling the flower throne */}
      {s >= 9 ? (
        <G>
          <Polygon points="57.5,56 43,43 49,43 58.5,52" fill={silverLeafMid} />
          <Polygon points="62.5,56 77,43 71,43 61.5,52" fill={t.leafShadow} />
        </G>
      ) : null}

      {/* Step 10: Broad faceted involucre receptacle throne */}
      {s >= 10 ? <Polygon points="47,46 60,41 73,46 67,51 53,51" fill={roseWood} /> : null}

      {/* Step 11: Closed tightly folded coral-tipped King Protea bud */}
      {s >= 11 && s < 14 ? (
        <G>
          <Polygon points="60,24 50,36 53,46 60,46" fill={t.bloomLight} />
          <Polygon points="60,24 70,36 67,46 60,46" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 14: Upper-outer dorsal starburst bracts crowning the back rim */}
      {s >= 14 ? (
        <G>
          <Polygon points={radialPetal(cx, cy + 4, -90, 6, 25, 4.6, 0.45)} fill={t.bloom} />
          <Polygon points={radialPetal(cx, cy + 4, -118, 6, 24.5, 4.4, 0.46)} fill={t.bloomLight} />
          <Polygon points={radialPetal(cx, cy + 4, -62, 6, 24.5, 4.4, 0.46)} fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 13: Mid-outer flared pointed coral-crimson bracts */}
      {s >= 13 ? (
        <G>
          <Polygon points={radialPetal(cx, cy + 5, -142, 6, 25.5, 4.5, 0.48)} fill={t.bloomLight} />
          <Polygon points={radialPetal(cx, cy + 5, -38, 6, 25.5, 4.5, 0.48)} fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 12: Wide outer horizontal-spiked starburst bracts left & right */}
      {s >= 12 ? (
        <G>
          <Polygon points={radialPetal(cx, cy + 6, -166, 6, 26.5, 4.3, 0.5)} fill={t.bloomMid} />
          <Polygon points={radialPetal(cx, cy + 6, -14, 6, 26.5, 4.3, 0.5)} fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 15: Second staggered inner ring of 4 pointed coral-rose bracts */}
      {s >= 15 ? (
        <G>
          <Polygon points={radialPetal(cx, cy + 5, -153, 5, 21.5, 3.8, 0.48)} fill={t.bloomLight} />
          <Polygon points={radialPetal(cx, cy + 5, -129, 5, 21.5, 3.8, 0.48)} fill={t.bloomMid} />
          <Polygon points={radialPetal(cx, cy + 5, -51, 5, 21.5, 3.8, 0.48)} fill={t.bloom} />
          <Polygon points={radialPetal(cx, cy + 5, -27, 5, 21.5, 3.8, 0.48)} fill={t.bloomShadow} />
        </G>
      ) : null}

      {/* Step 17: Faceted ivory-cream velvet dome in the heart of the chalice */}
      {s >= 17 ? (
        <G>
          <Polygon points="47,39 51,28 60,24 69,28 73,39 60,44" fill={ivoryMid} />
          <Polygon points="47,39 51,28 60,24 60,42" fill={ivoryBright} />
          <Polygon points="60,24 69,28 73,39 60,42" fill={ivoryShadow} />
        </G>
      ) : null}

      {/* Step 18: Sculpted peaked velvet dome facets & dusty-rose pollen crown */}
      {s >= 18 ? (
        <G>
          <Polygon points="53,33 60,20.5 67,33 60,38" fill={ivoryBright} />
          <Polygon points="60,20.5 67,33 60,38" fill={ivoryMid} />
          <Polygon points="57.2,23.5 60,19.5 62.8,23.5 60,26" fill={t.bloomLight} />
        </G>
      ) : null}

      {/* Step 16: Front overlapping coral bracts locking the sculpted chalice base */}
      {s >= 16 ? (
        <G>
          <Polygon points="43,39 51,35 58,47 49,47.5" fill={t.bloomLight} />
          <Polygon points="77,39 69,35 62,47 71,47.5" fill={t.bloomShadow} />
          <Polygon points="60,36.5 53,43 56,48.5 64,48.5 67,43" fill={t.bloom} />
        </G>
      ) : null}

      {/* Step 19: Sunlit top-left pearl-pink bract tips & velvet dome sheen */}
      {s >= 19 ? (
        <G>
          <Polygon points="39,25 43.5,26.5 41.5,30 37.5,27.5" fill="#FFE0E8" />
          <Polygon points="48.5,18.5 52,20.8 49.5,24 47,21" fill="#FFE0E8" />
          <Polygon points="55,31 58.5,26.5 59.5,32 56.2,34.5" fill="#FFFFFF" opacity={0.78} />
        </G>
      ) : null}

      {/* Step 20: Regal ivory-gold apex glint on velvet dome */}
      {s >= 20 ? <Polygon points={diamondPoly(60, 20.5, 2.0, 2.2)} fill="#FFF8DC" /> : null}
    </G>
  );
}

/* ============================================================================
 * 8. HYDRANGEA — Starlit / Azure Hydrangea (Hydrangea macrophylla)
 * Wide dark-emerald serrated foliage cradling 3 lush faceted geodesic blossom
 * spheres blended in cerulean sky-blue, periwinkle, and soft seafoam florets.
 * ============================================================================ */

function renderGeodesicSphereTiles(
  cx: number,
  cy: number,
  r: number,
  phase: 'base' | 'lower' | 'full',
  cerulean: string,
  skyLight: string,
  periwinkle: string,
  seafoam: string,
  deepBlue: string,
  keyPrefix: string,
): React.ReactNode {
  return (
    <G key={keyPrefix}>
      {/* Base octagonal geodesic sphere volume */}
      <Polygon points={regularPoly(cx, cy, r, r * 0.96, 8, 22.5)} fill={deepBlue} />
      {phase === 'lower' || phase === 'full' ? (
        <G>
          {/* Lower-right shaded periwinkle & cerulean geodesic facets */}
          <Polygon
            points={pts([
              [cx, cy],
              [cx + r * 0.88, cy - r * 0.1],
              [cx + r * 0.62, cy + r * 0.68],
              [cx, cy + r * 0.86],
            ])}
            fill={periwinkle}
          />
          <Polygon
            points={pts([
              [cx - r * 0.72, cy + r * 0.52],
              [cx, cy + r * 0.08],
              [cx + r * 0.08, cy + r * 0.92],
              [cx - r * 0.56, cy + r * 0.76],
            ])}
            fill={cerulean}
          />
          {/* Right-upper cerulean floret diamond */}
          <Polygon
            points={diamondPoly(cx + r * 0.42, cy - r * 0.24, r * 0.36, r * 0.36)}
            fill={cerulean}
          />
        </G>
      ) : null}
      {phase === 'full' ? (
        <G>
          {/* Upper-left sunlit sky-blue geodesic plane */}
          <Polygon
            points={pts([
              [cx - r * 0.88, cy - r * 0.14],
              [cx - r * 0.38, cy - r * 0.84],
              [cx + r * 0.22, cy - r * 0.68],
              [cx - r * 0.02, cy + r * 0.05],
              [cx - r * 0.78, cy + r * 0.26],
            ])}
            fill={skyLight}
          />
          {/* Soft seafoam floret facets blended into the cluster */}
          <Polygon
            points={diamondPoly(cx - r * 0.4, cy + r * 0.18, r * 0.34, r * 0.34)}
            fill={seafoam}
          />
          <Polygon
            points={diamondPoly(cx + r * 0.12, cy - r * 0.48, r * 0.3, r * 0.3)}
            fill={seafoam}
          />
          {/* Bright central cerulean-sky star floret */}
          <Polygon
            points={diamondPoly(cx - r * 0.14, cy - r * 0.16, r * 0.32, r * 0.32)}
            fill={cerulean}
          />
        </G>
      ) : null}
    </G>
  );
}

function renderHydrangea(props: FlowerRenderProps): React.ReactNode {
  const { step: s, palette, cultivarTier, isThumb, isHero } = props;
  if (s <= 0) return null;

  const t = deriveTones(palette);
  const darkEmerald = mixHex(t.leafShadow, '#123F2A', 0.35);
  const periwinkle = tintAccent('#7B7AE8', cultivarTier);
  const seafoam = tintAccent('#7AD8CC', cultivarTier);
  const deepBlue = mixHex(t.bloom, '#223A78', 0.42);
  const starIce = tintAccent('#E8F5FF', cultivarTier);

  return (
    <G>
      {/* Step 20: Grand Finale double-octagon halo behind the 3 geodesic spheres */}
      {s >= 20
        ? renderFinaleHalo(60, 35, 32, cultivarTier, isThumb, isHero, [
            [20, 22, 2.0],
            [100, 22, 2.0],
            [60, 10, 2.0],
            [18, 48, 1.8],
          ])
        : null}

      {/* Step 1: Woody dark-emerald root crown nestled at soil anchor */}
      {s >= 1 ? <Polygon points="55.5,82 60,77.5 64.5,82 60,83" fill={darkEmerald} /> : null}

      {/* Step 2: Sturdy basal hydrangea shoot rising upward */}
      {s >= 2 ? <Polygon points="57.4,83 62.6,83 62,72 58,72" fill={t.stem} /> : null}

      {/* Step 3: First wide pair of dark-emerald basal leaves */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,78 44,72 41,78 57,82" fill={t.leaf} />
          <Polygon points="61,78 76,72 79,78 63,82" fill={darkEmerald} />
        </G>
      ) : null}

      {/* Step 4: Three woody branching stems forking outward to the 3 cluster seats */}
      {s >= 4 ? (
        <G>
          <Polygon points={segmentPoly(58, 78, 42, 54, 3.2, 2.8)} fill={t.stemLight} />
          <Polygon points={segmentPoly(60, 78, 60, 44, 3.6, 3.0)} fill={t.stem} />
          <Polygon points={segmentPoly(62, 78, 78, 54, 3.2, 2.8)} fill={t.stemShadow} />
        </G>
      ) : null}

      {/* Step 5: Wide lower-left dark-emerald serrated foliage wing */}
      {s >= 5 ? (
        <G>
          <Polygon points="56,74 36,61 24,65 16,74 28,80 48,80" fill={t.leaf} />
          <Polygon points="56,74 36,61 24,65 38,73" fill={t.leafLight} />
          <Polygon points="16,74 28,80 48,80 38,73" fill={darkEmerald} />
        </G>
      ) : null}

      {/* Step 6: Wide lower-right dark-emerald serrated foliage wing */}
      {s >= 6 ? (
        <G>
          <Polygon points="64,74 84,61 96,65 104,74 92,80 72,80" fill={t.leafShadow} />
          <Polygon points="64,74 84,61 96,65 82,73" fill={t.leaf} />
          <Polygon points="104,74 92,80 72,80 82,73" fill={darkEmerald} />
        </G>
      ) : null}

      {/* Step 7: Broad foreground-center serrated emerald leaf */}
      {s >= 7 ? (
        <G>
          <Polygon points="60,60 46,68 49,79 60,82 71,79 74,68" fill={t.leaf} />
          <Polygon points="60,60 46,68 49,79 60,82" fill={t.leafLight} />
        </G>
      ) : null}

      {/* Step 8: Upper-left & upper-right cradling serrated leaves framing the spheres */}
      {s >= 8 ? (
        <G>
          <Polygon points="44,61 24,51 19,58 30,66 46,65" fill={t.leafLight} />
          <Polygon points="76,61 96,51 101,58 90,66 74,65" fill={darkEmerald} />
        </G>
      ) : null}

      {/* Step 9: Tight seafoam-green bud domes perched on all 3 branching stems */}
      {s >= 9 && s < 12 ? (
        <G>
          <Polygon points={regularPoly(38, 45, 7, 6.5, 6, 15)} fill={seafoam} />
          <Polygon points={regularPoly(60, 32, 8, 7.5, 6, 15)} fill={seafoam} />
          <Polygon points={regularPoly(82, 45, 7, 6.5, 6, 15)} fill={t.leafLight} />
        </G>
      ) : null}

      {/* Step 10, 13, 14: Left geodesic blossom sphere (38, 44) */}
      {s >= 10
        ? renderGeodesicSphereTiles(
            38,
            44,
            13.8,
            s >= 14 ? 'full' : s >= 13 ? 'lower' : 'base',
            t.bloom,
            t.bloomLight,
            periwinkle,
            seafoam,
            deepBlue,
            'hyd-left',
          )
        : null}

      {/* Step 11, 15, 16: Right geodesic blossom sphere (82, 44) */}
      {s >= 11
        ? renderGeodesicSphereTiles(
            82,
            44,
            13.8,
            s >= 16 ? 'full' : s >= 15 ? 'lower' : 'base',
            t.bloom,
            t.bloomLight,
            periwinkle,
            seafoam,
            deepBlue,
            'hyd-right',
          )
        : null}

      {/* Step 12, 17, 18: Center-high hero geodesic blossom sphere (60, 29.5) */}
      {s >= 12
        ? renderGeodesicSphereTiles(
            60,
            29.5,
            15.2,
            s >= 18 ? 'full' : s >= 17 ? 'lower' : 'base',
            t.bloom,
            t.bloomLight,
            periwinkle,
            seafoam,
            deepBlue,
            'hyd-center',
          )
        : null}

      {/* Step 19: Starlit pale-ice floret sparkles across all 3 geodesic crests */}
      {s >= 19 ? (
        <G>
          <Polygon points={diamondPoly(55, 22.5, 2.8, 2.8)} fill={starIce} />
          <Polygon points={diamondPoly(33, 38, 2.5, 2.5)} fill={starIce} />
          <Polygon points={diamondPoly(77, 38.5, 2.4, 2.4)} fill={starIce} />
          <Polygon points={diamondPoly(64, 29, 2.2, 2.2)} fill={seafoam} />
        </G>
      ) : null}

      {/* Step 20: Luminous starlit gem crowning the hero hydrangea sphere */}
      {s >= 20 ? <Polygon points={diamondPoly(58, 20.5, 2.2, 2.4)} fill="#FFFFFF" /> : null}
    </G>
  );
}

/* ============================================================================
 * PUBLIC DISPATCHER
 * ============================================================================ */

export function renderFlowerSpecies(
  speciesId: FlowerSpeciesId,
  props: FlowerRenderProps,
): React.ReactNode {
  const safeStep = Math.max(0, Math.min(20, Math.round(props.step)));
  if (safeStep <= 0) return null;

  const normalizedProps: FlowerRenderProps = {
    ...props,
    step: safeStep,
  };

  switch (speciesId) {
    case 'sunflower':
      return renderSunflower(normalizedProps);
    case 'tulip':
      return renderTulip(normalizedProps);
    case 'lotus':
      return renderLotus(normalizedProps);
    case 'orchid':
      return renderOrchid(normalizedProps);
    case 'marigold':
      return renderMarigold(normalizedProps);
    case 'lavender':
      return renderLavender(normalizedProps);
    case 'protea':
      return renderProtea(normalizedProps);
    case 'hydrangea':
      return renderHydrangea(normalizedProps);
  }
}
