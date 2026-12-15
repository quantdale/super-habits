import React from 'react';
import { G, Polygon } from 'react-native-svg';
import type { CultivarPalette, CultivarTier } from '@/reboot/progression/botanicalCatalog';

export const TREE_SPECIES_IDS = [
  'maple',
  'sakura',
  'pine',
  'bonsai',
  'citrus',
  'olive',
  'wisteria',
  'ginkgo',
] as const;

export type TreeSpeciesId = (typeof TREE_SPECIES_IDS)[number];

export type BotanicalRenderProps = {
  step: number; // 0..20
  palette: CultivarPalette;
  cultivarTier: CultivarTier;
  isThumb: boolean;
  isHero: boolean;
};

/* ============================================================================
 * Pure color helpers (keeps trunks & species accents cultivar-harmonious)
 * ============================================================================ */

function parseHex(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [120, 96, 80];
}

function toHex(r: number, g: number, b: number): string {
  const byte = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

function mixHex(base: string, target: string, weight: number): string {
  const t = Math.max(0, Math.min(1, weight));
  const [br, bg, bb] = parseHex(base);
  const [tr, tg, tb] = parseHex(target);
  return toHex(br + (tr - br) * t, bg + (tg - bg) * t, bb + (tb - bb) * t);
}

type BarkTones = {
  light: string;
  mid: string;
  dark: string;
};

function resolveBarkTones(stemColor: string): BarkTones {
  return {
    light: mixHex(stemColor, '#F7EBDC', 0.24),
    mid: stemColor,
    dark: mixHex(stemColor, '#1D1410', 0.34),
  };
}

/* ============================================================================
 * Stage 20 Grand Finale: Faceted Radiance Halo & Floating Motes
 * ============================================================================ */

type HaloProps = {
  cultivarTier: CultivarTier;
  palette: CultivarPalette;
  isThumb: boolean;
  isHero: boolean;
  cx: number;
  cy: number;
  r: number;
};

function renderCrownHalo({
  cultivarTier,
  palette,
  isThumb,
  isHero,
  cx,
  cy,
  r,
}: HaloProps): React.ReactNode {
  const outerOpacity = isHero ? 0.3 : isThumb ? 0.2 : 0.25;
  const innerOpacity = isHero ? 0.4 : isThumb ? 0.26 : 0.33;
  const topY = Math.max(6, cy - r);
  const botY = Math.min(78, cy + r);
  const leftX = Math.max(12, cx - r);
  const rightX = Math.min(108, cx + r);

  if (cultivarTier === 'classic') {
    const soft = mixHex(palette.bloomLight, '#FFF3D4', 0.45);
    const warm = mixHex(palette.bloomColor, '#FCE4B4', 0.55);
    return (
      <G>
        <Polygon
          points={`${cx},${topY} ${rightX},${cy} ${cx},${botY} ${leftX},${cy}`}
          fill={warm}
          fillOpacity={outerOpacity}
        />
        <Polygon
          points={`${cx},${topY} ${cx},${cy} ${leftX},${cy}`}
          fill={soft}
          fillOpacity={innerOpacity}
        />
      </G>
    );
  }

  if (cultivarTier === 'golden') {
    const d = Math.round(r * 0.72);
    return (
      <G>
        <Polygon
          points={`${cx},${topY} ${rightX},${cy} ${cx},${botY} ${leftX},${cy}`}
          fill="#F5BE38"
          fillOpacity={outerOpacity}
        />
        <Polygon
          points={`${cx - d},${Math.max(8, cy - d)} ${cx + d},${Math.max(8, cy - d)} ${cx + d},${Math.min(76, cy + d)} ${cx - d},${Math.min(76, cy + d)}`}
          fill="#FFE88A"
          fillOpacity={innerOpacity * 0.78}
        />
        <Polygon
          points={`${cx},${topY} ${cx + Math.round(r * 0.45)},${cy} ${cx},${botY} ${cx - Math.round(r * 0.45)},${cy}`}
          fill="#FFF6C7"
          fillOpacity={innerOpacity * 0.65}
        />
      </G>
    );
  }

  if (cultivarTier === 'moonlit') {
    const w = Math.round(r * 0.86);
    const h = Math.round(r * 0.5);
    return (
      <G>
        <Polygon
          points={`${cx},${topY} ${cx + w},${cy - h} ${cx + w},${cy + h} ${cx},${botY} ${cx - w},${cy + h} ${cx - w},${cy - h}`}
          fill="#9BC2F7"
          fillOpacity={outerOpacity}
        />
        <Polygon
          points={`${cx},${topY} ${cx + Math.round(w * 0.55)},${cy} ${cx},${botY} ${cx - Math.round(w * 0.55)},${cy}`}
          fill="#E8F3FF"
          fillOpacity={innerOpacity}
        />
        <Polygon
          points={`${cx},${topY} ${cx},${cy} ${cx - w},${cy - h}`}
          fill="#FFFFFF"
          fillOpacity={innerOpacity * 0.7}
        />
      </G>
    );
  }

  // 'royal' — double octagonal starlight halo
  const o = Math.round(r * 0.94);
  const m = Math.round(r * 0.4);
  const ir = Math.round(r * 0.74);
  const im = Math.round(ir * 0.42);
  const clampTop = (v: number) => Math.max(6, v);
  const clampBot = (v: number) => Math.min(78, v);
  const clampLeft = (v: number) => Math.max(12, v);
  const clampRight = (v: number) => Math.min(108, v);

  return (
    <G>
      <Polygon
        points={[
          `${cx - m},${clampTop(cy - o)}`,
          `${cx + m},${clampTop(cy - o)}`,
          `${clampRight(cx + o)},${cy - m}`,
          `${clampRight(cx + o)},${cy + m}`,
          `${cx + m},${clampBot(cy + o)}`,
          `${cx - m},${clampBot(cy + o)}`,
          `${clampLeft(cx - o)},${cy + m}`,
          `${clampLeft(cx - o)},${cy - m}`,
        ].join(' ')}
        fill="#B678F5"
        fillOpacity={outerOpacity}
      />
      <Polygon
        points={[
          `${cx},${clampTop(cy - ir - 2)}`,
          `${cx + im + 5},${clampTop(cy - ir + 4)}`,
          `${clampRight(cx + ir + 2)},${cy}`,
          `${cx + im + 5},${clampBot(cy + ir - 4)}`,
          `${cx},${clampBot(cy + ir + 2)}`,
          `${cx - im - 5},${clampBot(cy + ir - 4)}`,
          `${clampLeft(cx - ir - 2)},${cy}`,
          `${cx - im - 5},${clampTop(cy - ir + 4)}`,
        ].join(' ')}
        fill="#FFE38A"
        fillOpacity={innerOpacity}
      />
    </G>
  );
}

function renderFloatingMotes(
  cultivarTier: CultivarTier,
  palette: CultivarPalette,
  isThumb: boolean,
  points: readonly [number, number, number][],
): React.ReactNode {
  if (isThumb) return null;
  const primaryFill =
    cultivarTier === 'golden'
      ? '#FFE580'
      : cultivarTier === 'moonlit'
        ? '#E6F2FF'
        : cultivarTier === 'royal'
          ? '#F3D2FF'
          : palette.bloomLight;
  const secondaryFill =
    cultivarTier === 'golden'
      ? '#F5B83D'
      : cultivarTier === 'moonlit'
        ? '#A8CBFA'
        : cultivarTier === 'royal'
          ? '#FFE48F'
          : palette.bloomColor;

  return (
    <G>
      {points.map(([x, y, rad], idx) => (
        <Polygon
          key={`${x}-${y}-${idx}`}
          points={`${x},${y - rad} ${x + rad},${y} ${x},${y + rad} ${x - rad},${y}`}
          fill={idx % 2 === 0 ? primaryFill : secondaryFill}
          fillOpacity={0.92}
        />
      ))}
    </G>
  );
}

/* ============================================================================
 * 1. JAPANESE MAPLE (Acer palmatum)
 * Dark Y-forked trunk carrying 3 wide, flat-bottomed stepped horizontal pagoda
 * star-leaf tiers with notched serrated silhouettes, crimson/vermilion highlights,
 * golden samara glints, and 2 drifting autumn leaves at Stage 19-20.
 * ============================================================================ */

function renderMaple({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);
  const vermilion = mixHex(palette.leafLight, '#FF8B5E', 0.25);

  return (
    <G>
      {/* Step 20: Radiance Halo behind pagoda crown */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 33,
            r: 27,
          })
        : null}

      {/* Step 9: Back shadow pagoda silhouettes */}
      {s >= 9 ? (
        <G>
          <Polygon points="16,52 24,42 35,44 43,39 54,46 54,53" fill={palette.leafShadow} />
          <Polygon points="62,45 73,35 84,37 94,33 105,43 103,46" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 1: Winged maple samara seed on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="56,83 60,78 65,80 62,83" fill={palette.bloomColor} />
          <Polygon points="56,83 60,78 60,83" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 2: Crimson emerging shoot */}
      {s >= 2 ? (
        <Polygon points="58.4,83 61.6,83 61.2,71 58.6,71" fill={palette.leafPrimary} />
      ) : null}

      {/* Step 3: Twin pointed maple cotyledons (preserved as young basal collar) */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,75 49,71 53,77 59,78" fill={palette.leafLight} />
          <Polygon points="61,75 71,71 67,77 61,78" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Sturdy dark rooted lower trunk anchored strictly at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="54,83 60,83 60,64 56,64" fill={bark.light} />
          <Polygon points="60,83 66,83 64,64 60,64" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Upper dark trunk rising to Y-fork crotch */}
      {s >= 5 ? (
        <G>
          <Polygon points="56,65 60,65 60,51 56.5,52" fill={bark.mid} />
          <Polygon points="60,65 64,65 63.5,51 60,51" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Left Y-fork foundation bough */}
      {s >= 6 ? <Polygon points="58,55 34,47 36,44 60,51" fill={bark.mid} /> : null}

      {/* Step 7: Right Y-fork foundation bough */}
      {s >= 7 ? <Polygon points="60,54 85,43 83,40 59,50" fill={bark.dark} /> : null}

      {/* Step 8: Central stepped pagoda leader bough */}
      {s >= 8 ? (
        <G>
          <Polygon points="58,52 62,52 60.5,31 57,31" fill={bark.mid} />
          <Polygon points="58,39 46,32 48,30 60,36" fill={bark.light} />
        </G>
      ) : null}

      {/* Step 10: Tier 1 (Lower-left wide flat-bottomed serrated pagoda star-leaf tier) */}
      {s >= 10 ? (
        <G>
          <Polygon points="13,52 21,44 26,46 33,39 39,43 46,38 56,52" fill={palette.leafPrimary} />
          <Polygon points="13,52 21,44 26,46 33,39 37,52" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Tier 2 (Mid-right stepped flat-bottomed serrated pagoda star-leaf tier) */}
      {s >= 11 ? (
        <G>
          <Polygon points="58,45 68,36 74,39 82,31 89,36 96,33 107,45" fill={palette.leafPrimary} />
          <Polygon points="58,45 68,36 74,39 82,31 82,45" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 12: Flat under-tier shadow shelves on Tiers 1 & 2 */}
      {s >= 12 ? (
        <G>
          <Polygon points="15,52 55,52 50,56 21,55" fill={palette.leafShadow} />
          <Polygon points="60,45 105,45 99,49 66,48" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Tier 3 (Crowning apex wide flat-bottomed pagoda star-leaf tier) */}
      {s >= 13 ? (
        <G>
          <Polygon
            points="25,31 35,22 42,25 50,17 55,21 60,14 66,21 73,18 81,25 88,23 95,31"
            fill={palette.leafPrimary}
          />
          <Polygon points="25,31 35,22 42,25 50,17 55,21 60,14 58,31" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 14: Early golden winged samara glints tucked under pagoda eaves */}
      {s >= 14 ? (
        <G>
          <Polygon points="28,53 33,56 29,59 25,56" fill={palette.bloomColor} />
          <Polygon points="88,46 93,49 89,52 85,49" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 15: Lush inner crimson star-leaf bridge & crown shelf shadow */}
      {s >= 15 ? (
        <G>
          <Polygon points="36,39 46,31 53,34 61,28 69,34 78,39" fill={palette.leafPrimary} />
          <Polygon points="28,31 92,31 86,35 34,35" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 16: Swelling warm vermilion mid-tier star highlights */}
      {s >= 16 ? (
        <G>
          <Polygon points="21,44 33,39 39,43 29,48" fill={vermilion} />
          <Polygon points="68,36 82,31 88,36 76,41" fill={vermilion} />
          <Polygon points="44,25 60,14 64,23 50,27" fill={vermilion} />
        </G>
      ) : null}

      {/* Step 17: Full golden samaras & pagoda eave accents */}
      {s >= 17 ? (
        <G>
          <Polygon points="46,49 51,52 47,55 43,52" fill={palette.bloomLight} />
          <Polygon points="73,41 78,44 74,47 70,44" fill={palette.bloomColor} />
          <Polygon points="59,25 63,28 59,31 55,28" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit rim facets */}
      {s >= 18 ? (
        <G>
          <Polygon points="13,52 21,44 26,46 19,51" fill={palette.bloomLight} fillOpacity={0.75} />
          <Polygon points="25,31 35,22 42,25 32,30" fill={palette.bloomLight} fillOpacity={0.75} />
          <Polygon points="50,17 60,14 57,21 48,22" fill={palette.bloomLight} fillOpacity={0.85} />
        </G>
      ) : null}

      {/* Step 19: Golden sunlit crown tips + 1st drifting autumn maple leaf */}
      {s >= 19 ? (
        <G>
          <Polygon points="60,14 63,18 60,21 57,18" fill={palette.bloomLight} />
          <Polygon points="16,64 21,60 24,63 21,67 17,67" fill={palette.leafLight} />
          <Polygon points="21,60 24,63 21,67 20,64" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 20: 2nd drifting autumn maple leaf + floating motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="95,55 100,52 102,56 98,59 95,58" fill={vermilion} />
          <Polygon points="98,59 102,56 100,52 98,56" fill={palette.leafPrimary} />
          {renderFloatingMotes(cultivarTier, palette, isThumb, [
            [18, 24, 3.2],
            [100, 21, 3.0],
            [44, 11, 2.8],
          ])}
        </G>
      ) : null}
    </G>
  );
}

/* ============================================================================
 * 2. CHERRY BLOSSOM (Prunus serrulata)
 * Gracefully leaning trunk sweeping toward upper-right with low cantilevered
 * left bough, billowing soft-faceted heptagonal pink blossom clouds, white
 * inner highlights, and 3 diagonal drifting cherry petals at Stage 19-20.
 * ============================================================================ */

function renderSakura({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);

  return (
    <G>
      {/* Step 20: Radiance Halo behind billowing crown */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 62,
            cy: 33,
            r: 27,
          })
        : null}

      {/* Step 9: Deep rose back cloud shadows */}
      {s >= 9 ? (
        <G>
          <Polygon points="15,50 22,42 36,41 45,48 42,57 25,58 14,55" fill={palette.leafShadow} />
          <Polygon points="66,40 76,29 94,28 106,37 104,48 88,52 70,48" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 1: Plump faceted cherry pit on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="56,82 60,78 64,82 60,83" fill={bark.mid} />
          <Polygon points="56,82 60,78 60,83" fill={bark.light} />
        </G>
      ) : null}

      {/* Step 2: Gracefully leaning young sakura shoot */}
      {s >= 2 ? <Polygon points="58.5,83 61.5,83 64,71 61,71" fill={palette.leafPrimary} /> : null}

      {/* Step 3: Twin pink-blushed cotyledons (kept as low basal sprouts) */}
      {s >= 3 ? (
        <G>
          <Polygon points="61,74 52,70 54,76 61,77" fill={palette.leafLight} />
          <Polygon points="63,73 72,69 70,75 63,76" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Rooted leaning lower cherry trunk at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="55,83 60,83 65,65 59,66" fill={bark.light} />
          <Polygon points="60,83 65,83 69,65 65,65" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Mid trunk sweeping dramatically toward upper-right */}
      {s >= 5 ? (
        <G>
          <Polygon points="59,66 64,66 72,48 66,49" fill={bark.mid} />
          <Polygon points="64,66 69,65 76,48 72,48" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Low cantilevered left bough */}
      {s >= 6 ? (
        <G>
          <Polygon points="61,61 30,52 32,48 63,56" fill={bark.mid} />
          <Polygon points="34,52 24,50 26,47 37,49" fill={bark.light} />
        </G>
      ) : null}

      {/* Step 7: Sweeping upper-right crown bough */}
      {s >= 7 ? <Polygon points="69,50 92,38 89,34 67,46" fill={bark.dark} /> : null}

      {/* Step 8: Graceful arching upper-left counter-balance limb */}
      {s >= 8 ? <Polygon points="67,49 48,32 52,30 71,46" fill={bark.mid} /> : null}

      {/* Step 10: Low-left cantilevered heptagonal blossom cloud */}
      {s >= 10 ? (
        <G>
          <Polygon points="13,50 18,41 29,38 41,42 46,50 38,57 21,57" fill={palette.leafPrimary} />
          <Polygon points="13,50 18,41 29,38 35,48 21,57" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Sweeping upper-right heptagonal blossom cloud */}
      {s >= 11 ? (
        <G>
          <Polygon
            points="65,39 73,27 88,25 101,31 107,41 97,49 76,49"
            fill={palette.leafPrimary}
          />
          <Polygon points="65,39 73,27 88,25 89,38 76,49" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 12: Deep rose sculpted under-cloud shadows */}
      {s >= 12 ? (
        <G>
          <Polygon points="21,57 38,57 46,50 34,53" fill={palette.leafShadow} />
          <Polygon points="76,49 97,49 107,41 91,45" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Crowning apex heptagonal sakura cloud */}
      {s >= 13 ? (
        <G>
          <Polygon points="33,31 41,19 56,14 72,17 82,27 74,37 44,37" fill={palette.leafPrimary} />
          <Polygon points="33,31 41,19 56,14 60,28 44,37" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 14: Early pale blush inner blossom facets */}
      {s >= 14 ? (
        <G>
          <Polygon points="22,45 30,41 35,48 26,52" fill={palette.bloomColor} />
          <Polygon points="75,33 87,29 93,37 82,42" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 15: Mid-canopy billowing filler cloud */}
      {s >= 15 ? (
        <G>
          <Polygon points="43,43 52,33 67,33 74,41 66,48 50,48" fill={palette.leafPrimary} />
          <Polygon points="43,43 52,33 61,38 50,48" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 16: Expanding soft pink sakura inner clouds */}
      {s >= 16 ? (
        <G>
          <Polygon points="44,25 56,18 67,25 57,33" fill={palette.bloomColor} />
          <Polygon points="53,39 62,36 67,43 57,45" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 17: Luminous white inner blossom highlights */}
      {s >= 17 ? (
        <G>
          <Polygon points="25,44 30,42 32,47 26,48" fill={palette.bloomLight} />
          <Polygon points="50,23 58,19 62,25 54,28" fill={palette.bloomLight} />
          <Polygon points="80,33 87,31 89,36 82,38" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit rim facets */}
      {s >= 18 ? (
        <G>
          <Polygon points="13,50 18,41 29,38 22,45" fill={palette.bloomLight} fillOpacity={0.85} />
          <Polygon points="33,31 41,19 56,14 45,25" fill={palette.bloomLight} fillOpacity={0.85} />
          <Polygon points="65,39 73,27 84,26 74,34" fill={palette.bloomLight} fillOpacity={0.75} />
        </G>
      ) : null}

      {/* Step 19: 1st & 2nd diagonal drifting cherry petals + bright crest */}
      {s >= 19 ? (
        <G>
          <Polygon points="94,54 99,51 98,56 93,58" fill={palette.bloomLight} />
          <Polygon points="20,64 25,61 24,66 19,68" fill={palette.leafLight} />
          <Polygon points="56,14 61,17 56,21 52,18" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 20: 3rd diagonal drifting cherry petal + floating motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="41,68 46,65 45,70 40,72" fill={palette.bloomColor} />
          {renderFloatingMotes(cultivarTier, palette, isThumb, [
            [17, 25, 3.0],
            [101, 21, 3.2],
            [86, 62, 2.8],
          ])}
        </G>
      ) : null}
    </G>
  );
}

/* ============================================================================
 * 3. VALLEY PINE (Pinus thunbergii)
 * Crisp alpine conifer spire built whorl-by-whorl across 5 sharply stacked
 * downward-swept zigzag bough tiers tapering to a crisp needle peak, accented
 * with hanging faceted golden pine cones tucked beneath eaves.
 * ============================================================================ */

function renderPine({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);

  return (
    <G>
      {/* Step 20: Alpine radiance halo behind conifer spire */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 35,
            r: 29,
          })
        : null}

      {/* Step 1: Faceted pine seed on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="57,83 60,77 63,83" fill={palette.bloomColor} />
          <Polygon points="57,83 60,77 60,83" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 2: Crisp upright needle spear sprout */}
      {s >= 2 ? <Polygon points="58.4,83 61.6,83 60,70" fill={palette.leafLight} /> : null}

      {/* Step 3: Starry pine seedling needle tuft (remains at collar base) */}
      {s >= 3 ? (
        <G>
          <Polygon points="60,74 51,77 56,79 60,77" fill={palette.leafLight} />
          <Polygon points="60,74 69,77 64,79 60,77" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Sturdy centered alpine cedar trunk at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="55,83 60,83 60,64 56.5,64" fill={bark.light} />
          <Polygon points="60,83 65,83 63.5,64 60,64" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Tier 1 (Bottom whorl — left downward-swept zigzag bough) */}
      {s >= 5 ? (
        <Polygon points="60,54 15,72 26,74 34,70 46,74 60,71" fill={palette.leafLight} />
      ) : null}

      {/* Step 6: Tier 1 (Bottom whorl — right downward-swept zigzag bough) */}
      {s >= 6 ? (
        <Polygon points="60,54 105,72 94,74 86,70 74,74 60,71" fill={palette.leafPrimary} />
      ) : null}

      {/* Step 7: Tier 1 deep under-eave shadow fold */}
      {s >= 7 ? (
        <Polygon points="60,63 105,72 94,74 86,70 74,74 60,71" fill={palette.leafShadow} />
      ) : null}

      {/* Step 8: Tier 2 (Second downward-swept zigzag whorl) */}
      {s >= 8 ? (
        <G>
          <Polygon points="60,44 21,61 32,63 40,59 50,63 60,60" fill={palette.leafLight} />
          <Polygon points="60,44 99,61 88,63 80,59 70,63 60,60" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 9: Tier 2 under-eave shadow plane */}
      {s >= 9 ? (
        <Polygon points="60,53 99,61 88,63 80,59 70,63 60,60" fill={palette.leafShadow} />
      ) : null}

      {/* Step 10: Tier 3 (Mid alpine zigzag whorl) */}
      {s >= 10 ? (
        <G>
          <Polygon points="60,34 29,50 38,52 46,48 60,50" fill={palette.leafLight} />
          <Polygon points="60,34 91,50 82,52 74,48 60,50" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 11: Tier 4 (Upper alpine zigzag whorl) */}
      {s >= 11 ? (
        <G>
          <Polygon points="60,24 37,39 46,41 52,38 60,40" fill={palette.leafLight} />
          <Polygon points="60,24 83,39 74,41 68,38 60,40" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 12: Deep conifer stair-step shadows under Tiers 3 & 4 */}
      {s >= 12 ? (
        <G>
          <Polygon points="60,43 91,50 82,52 74,48 60,50" fill={palette.leafShadow} />
          <Polygon points="60,33 83,39 74,41 68,38 60,40" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Tier 5 (Crisp needle peak spire) */}
      {s >= 13 ? (
        <G>
          <Polygon points="60,14 46,29 53,30 60,28" fill={palette.leafLight} />
          <Polygon points="60,14 74,29 67,30 60,28" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 14: Lower pair of hanging faceted golden pine cones beneath Tier 1 eaves */}
      {s >= 14 ? (
        <G>
          <Polygon points="30,71 33.5,75 30,79 26.5,75" fill={palette.bloomColor} />
          <Polygon points="30,71 30,79 26.5,75" fill={palette.bloomLight} />
          <Polygon points="90,71 93.5,75 90,79 86.5,75" fill={palette.bloomColor} />
          <Polygon points="90,71 90,79 86.5,75" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 15: Sculpted spine ridge tufts reinforcing the alpine silhouette */}
      {s >= 15 ? (
        <G>
          <Polygon points="60,28 52,39 60,42 68,39" fill={palette.leafPrimary} />
          <Polygon points="60,48 48,60 60,64 72,60" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 16: Mid pair of hanging faceted golden pine cones beneath Tier 2 eaves */}
      {s >= 16 ? (
        <G>
          <Polygon points="36,60 39.5,64 36,68 32.5,64" fill={palette.bloomColor} />
          <Polygon points="36,60 36,68 32.5,64" fill={palette.bloomLight} />
          <Polygon points="84,60 87.5,64 84,68 80.5,64" fill={palette.bloomColor} />
          <Polygon points="84,60 84,68 80.5,64" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 17: Upper golden pine cones tucked beneath Tier 3 eaves */}
      {s >= 17 ? (
        <G>
          <Polygon points="43,49 46.2,52.5 43,56 39.8,52.5" fill={palette.bloomColor} />
          <Polygon points="77,49 80.2,52.5 77,56 73.8,52.5" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit rim facets down the entire left alpine slope */}
      {s >= 18 ? (
        <G>
          <Polygon points="60,14 46,29 51,28 60,19" fill={palette.bloomLight} fillOpacity={0.55} />
          <Polygon points="60,24 37,39 42,39 60,29" fill={palette.bloomLight} fillOpacity={0.45} />
          <Polygon points="60,34 29,50 34,50 60,39" fill={palette.bloomLight} fillOpacity={0.4} />
          <Polygon points="60,44 21,61 27,61 60,49" fill={palette.bloomLight} fillOpacity={0.35} />
        </G>
      ) : null}

      {/* Step 19: Golden needle spire crest star */}
      {s >= 19 ? (
        <G>
          <Polygon points="60,14 63.5,18.5 60,23 56.5,18.5" fill={palette.bloomLight} />
          <Polygon points="60,14 63.5,18.5 60,23" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 20: Alpine floating motes */}
      {s >= 20
        ? renderFloatingMotes(cultivarTier, palette, isThumb, [
            [24, 34, 3.0],
            [96, 30, 3.2],
            [32, 18, 2.8],
          ])
        : null}
    </G>
  );
}

/* ============================================================================
 * 4. STONE BONSAI (Juniperus procumbens)
 * Anchored in a wide shallow dish (y=83) with visible gnarled surface roots
 * (nebari), dramatic S-curved windswept trunk, and 4 offset flat-bottomed
 * emerald cloud pads dotted with tiny coral-terracotta azalea blooms.
 * ============================================================================ */

function renderBonsai({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);

  return (
    <G>
      {/* Step 20: Zen radiance halo behind bonsai crown */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 58,
            cy: 34,
            r: 27,
          })
        : null}

      {/* Step 9: Back shadow hulls for lower-left and mid-right pads */}
      {s >= 9 ? (
        <G>
          <Polygon points="15,57 24,47 39,47 44,57" fill={palette.leafShadow} />
          <Polygon points="69,48 80,37 97,38 104,48" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 1: Smooth stone-bonsai seed resting on dish crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="56,82 60,78 64,82 60,83" fill={bark.mid} />
          <Polygon points="56,82 60,78 60,83" fill={bark.light} />
        </G>
      ) : null}

      {/* Step 2: Windswept curved young bonsai shoot */}
      {s >= 2 ? <Polygon points="58.5,83 61.5,83 56,72 53.2,73" fill={bark.mid} /> : null}

      {/* Step 3: Twin emerald juniper cotyledon sprigs (preserved as mossy root tufts) */}
      {s >= 3 ? (
        <G>
          <Polygon points="56,76 47,74 50,79 56,79" fill={palette.leafLight} />
          <Polygon points="61,77 70,75 67,80 61,80" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Visible gnarled surface roots (nebari) gripping y=83 + root collar */}
      {s >= 4 ? (
        <G>
          <Polygon points="42,83 54,77 60,79 51,83" fill={bark.light} />
          <Polygon points="53,83 65,83 63,73 55,74" fill={bark.mid} />
          <Polygon points="63,78 76,83 67,83 61,80" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Lower dramatic S-curve trunk sweeping strongly left */}
      {s >= 5 ? (
        <G>
          <Polygon points="54,76 59,75 47,61 42,63" fill={bark.light} />
          <Polygon points="59,75 64,75 51,60 47,61" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Upper dramatic S-curve counter-sweep snapping back toward right */}
      {s >= 6 ? (
        <G>
          <Polygon points="42,63 48,61 65,45 59,44" fill={bark.light} />
          <Polygon points="48,61 52,61 68,46 65,45" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 7: Low-left cantilevered limb + mid-right horizontal bonsai limb */}
      {s >= 7 ? (
        <G>
          <Polygon points="46,61 25,56 26,53 47,57" fill={bark.mid} />
          <Polygon points="63,48 86,46 85,43 62,44" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 8: Upper S-crown leader curling back left-center + upper-right bough */}
      {s >= 8 ? (
        <G>
          <Polygon points="61,46 66,46 53,27 48,28" fill={bark.mid} />
          <Polygon points="58,38 79,32 78,29 57,34" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 10: Cloud Pad 1 (Low-left cantilevered flat-bottomed emerald pad) */}
      {s >= 10 ? (
        <G>
          <Polygon points="12,56 19,47 32,45 44,51 45,56" fill={palette.leafPrimary} />
          <Polygon points="12,56 19,47 32,45 30,56" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Cloud Pad 2 (Mid-right offset flat-bottomed emerald pad) */}
      {s >= 11 ? (
        <G>
          <Polygon points="68,47 76,37 91,36 105,42 106,47" fill={palette.leafPrimary} />
          <Polygon points="68,47 76,37 91,36 87,47" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 12: Cloud Pad 3 (Upper-right offset flat-bottomed pad) + lower shelf shadows */}
      {s >= 12 ? (
        <G>
          <Polygon points="63,33 71,24 85,23 96,29 96,33" fill={palette.leafPrimary} />
          <Polygon points="63,33 71,24 85,23 81,33" fill={palette.leafLight} />
          <Polygon points="14,56 44,56 40,59 18,59" fill={palette.leafShadow} />
          <Polygon points="70,47 104,47 99,50 74,50" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Cloud Pad 4 (Apex crowning flat-bottomed emerald pad) */}
      {s >= 13 ? (
        <G>
          <Polygon points="28,27 37,17 51,15 66,20 70,27" fill={palette.leafPrimary} />
          <Polygon points="28,27 37,17 51,15 49,27" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 14: First coral-terracotta azalea buds dotting Pads 1 & 2 */}
      {s >= 14 ? (
        <G>
          <Polygon points="23,48 26.5,51 23,54 19.5,51" fill={palette.bloomColor} />
          <Polygon points="84,39 87.5,42 84,45 80.5,42" fill={palette.bloomColor} />
          <Polygon points="95,41 98.2,44 95,46.8 91.8,44" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 15: Flat shadow undersides on Pads 3 & 4 + mossy nebari cushion */}
      {s >= 15 ? (
        <G>
          <Polygon points="65,33 94,33 90,36 69,36" fill={palette.leafShadow} />
          <Polygon points="30,27 68,27 64,30 34,30" fill={palette.leafShadow} />
          <Polygon points="44,83 52,79 58,83" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 16: Second wave of coral-terracotta azalea blooms on Pads 3 & 4 */}
      {s >= 16 ? (
        <G>
          <Polygon points="43,19 46.5,22 43,25 39.5,22" fill={palette.bloomColor} />
          <Polygon points="57,21 60.2,24 57,26.8 53.8,24" fill={palette.bloomColor} />
          <Polygon points="79,26 82.2,29 79,31.8 75.8,29" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 17: Bright coral-peach bloom highlights opening all azalea flowers */}
      {s >= 17 ? (
        <G>
          <Polygon points="23,48 25,51 21,51" fill={palette.bloomLight} />
          <Polygon points="43,19 45,22 41,22" fill={palette.bloomLight} />
          <Polygon points="84,39 86,42 82,42" fill={palette.bloomLight} />
          <Polygon points="34,49 37,52 34,55 31,52" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit emerald rim facets on all 4 pads */}
      {s >= 18 ? (
        <G>
          <Polygon points="12,56 19,47 32,45 23,51" fill={palette.leafLight} />
          <Polygon points="28,27 37,17 51,15 41,21" fill="#A6E3C2" fillOpacity={0.55} />
          <Polygon points="63,33 71,24 83,23 73,28" fill="#A6E3C2" fillOpacity={0.48} />
        </G>
      ) : null}

      {/* Step 19: Sunlit crown azalea crest & warm highlight on left nebari */}
      {s >= 19 ? (
        <G>
          <Polygon points="50,14 53.5,17 50,20 46.5,17" fill={palette.bloomLight} />
          <Polygon points="44,83 52,79 52,83" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 20: Floating bonsai conservatory motes */}
      {s >= 20
        ? renderFloatingMotes(cultivarTier, palette, isThumb, [
            [18, 34, 3.0],
            [100, 22, 3.0],
            [72, 12, 2.8],
          ])
        : null}
    </G>
  );
}

/* ============================================================================
 * 5. CITRUS TREE (Citrus reticulata)
 * Sturdy centered orchard trunk supporting a dense multi-faceted spherical-
 * hexagonal dark-emerald crown studded with 6 glowing 2-facet tangerines
 * and tiny cream 4-point neroli star blossoms.
 * ============================================================================ */

function renderCitrus({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);
  const neroliCream = mixHex(palette.bloomLight, '#FFFDF2', 0.65);

  const renderTangerine = (cx: number, cy: number, r: number) => (
    <G>
      <Polygon
        points={`${cx},${cy - r} ${cx + r},${cy - 1} ${cx + r * 0.6},${cy + r} ${cx - r * 0.6},${cy + r} ${cx - r},${cy - 1}`}
        fill={palette.bloomColor}
      />
      <Polygon
        points={`${cx},${cy - r} ${cx + 1},${cy + 1} ${cx - r * 0.6},${cy + r} ${cx - r},${cy - 1}`}
        fill={palette.bloomLight}
      />
    </G>
  );

  const renderNeroliStar = (cx: number, cy: number) => (
    <G>
      <Polygon
        points={`${cx},${cy - 3.6} ${cx + 1.6},${cy - 1.2} ${cx + 3.6},${cy} ${cx + 1.6},${cy + 1.2} ${cx},${cy + 3.6} ${cx - 1.6},${cy + 1.2} ${cx - 3.6},${cy} ${cx - 1.6},${cy - 1.2}`}
        fill={neroliCream}
      />
    </G>
  );

  return (
    <G>
      {/* Step 20: Sunlit orangery radiance halo */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 36,
            r: 29,
          })
        : null}

      {/* Step 9: Back hexagonal dark-emerald crown hull */}
      {s >= 9 ? (
        <Polygon points="24,42 36,24 84,24 96,42 84,58 36,58" fill={palette.leafShadow} />
      ) : null}

      {/* Step 1: Glossy citrus pip on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="57,82 60,78 63,82 60,83" fill={palette.bloomColor} />
          <Polygon points="57,82 60,78 60,83" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 2: Plump emerald citrus shoot */}
      {s >= 2 ? (
        <Polygon points="58.4,83 61.6,83 61.3,71 58.7,71" fill={palette.leafPrimary} />
      ) : null}

      {/* Step 3: Twin glossy citrus cotyledons (preserved as basal leaves) */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,75 49,71 52,77 59,78" fill={palette.leafLight} />
          <Polygon points="61,75 71,71 68,77 61,78" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Sturdy centered orchard lower trunk at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="54.5,83 60,83 60,62 56.5,62" fill={bark.light} />
          <Polygon points="60,83 65.5,83 63.5,62 60,62" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Upper orchard trunk rising into crown heart */}
      {s >= 5 ? (
        <G>
          <Polygon points="56.5,63 60,63 60,48 57.5,48" fill={bark.mid} />
          <Polygon points="60,63 63.5,63 62.5,48 60,48" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Symmetrical left orchard fork limb */}
      {s >= 6 ? <Polygon points="59,56 41,46 43,43 60,52" fill={bark.mid} /> : null}

      {/* Step 7: Symmetrical right orchard fork limb */}
      {s >= 7 ? <Polygon points="61,56 79,46 77,43 60,52" fill={bark.dark} /> : null}

      {/* Step 8: Central crown armature twigs */}
      {s >= 8 ? <Polygon points="58.2,52 61.8,52 61.2,35 58.8,35" fill={bark.mid} /> : null}

      {/* Step 10: Left spherical-hexagonal dark-emerald crown facets */}
      {s >= 10 ? (
        <G>
          <Polygon points="20,40 31,23 50,21 60,38 42,57 25,53" fill={palette.leafPrimary} />
          <Polygon points="20,40 31,23 50,21 44,39 25,53" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Right spherical-hexagonal dark-emerald crown facets */}
      {s >= 11 ? (
        <G>
          <Polygon points="60,38 70,21 89,23 100,40 95,53 78,57" fill={palette.leafPrimary} />
          <Polygon points="76,38 100,40 95,53 78,57" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 12: Lower spherical-hexagonal emerald shadow base */}
      {s >= 12 ? (
        <G>
          <Polygon points="42,57 60,38 78,57 60,62" fill={palette.leafShadow} />
          <Polygon points="25,53 44,39 42,57" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Crowning upper hexagonal orchard dome */}
      {s >= 13 ? (
        <G>
          <Polygon points="31,23 48,14 72,14 89,23 76,33 44,33" fill={palette.leafPrimary} />
          <Polygon points="31,23 48,14 62,14 58,33 44,33" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 14: First 3 cream 4-point neroli star blossoms */}
      {s >= 14 ? (
        <G>
          {renderNeroliStar(36, 31)}
          {renderNeroliStar(62, 22)}
          {renderNeroliStar(82, 34)}
        </G>
      ) : null}

      {/* Step 15: Multi-faceted spherical tessellation planes across crown heart */}
      {s >= 15 ? (
        <G>
          <Polygon points="44,33 60,26 76,33 60,46" fill={palette.leafLight} fillOpacity={0.65} />
          <Polygon points="60,26 76,33 76,47 60,46" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 16: First 3 glowing 2-facet tangerines */}
      {s >= 16 ? (
        <G>
          {renderTangerine(37, 45, 4.6)}
          {renderTangerine(60, 36, 4.8)}
          {renderTangerine(83, 44, 4.6)}
        </G>
      ) : null}

      {/* Step 17: Remaining 3 glowing 2-facet tangerines (6 total!) + 2 neroli stars */}
      {s >= 17 ? (
        <G>
          {renderTangerine(48, 25, 4.3)}
          {renderTangerine(73, 27, 4.3)}
          {renderTangerine(55, 51, 4.4)}
          {renderNeroliStar(47, 39)}
          {renderNeroliStar(71, 46)}
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit emerald rim facets */}
      {s >= 18 ? (
        <G>
          <Polygon points="31,23 48,14 56,14 40,24" fill="#A2E8BE" fillOpacity={0.55} />
          <Polygon points="20,40 31,23 36,29 25,43" fill="#A2E8BE" fillOpacity={0.48} />
        </G>
      ) : null}

      {/* Step 19: Sunlit crown neroli star & tangerine glints */}
      {s >= 19 ? (
        <G>
          {renderNeroliStar(60, 16)}
          <Polygon points="58,33 61,35 58,37 56,35" fill="#FFF7D6" />
        </G>
      ) : null}

      {/* Step 20: Floating orangery motes */}
      {s >= 20
        ? renderFloatingMotes(cultivarTier, palette, isThumb, [
            [17, 26, 3.0],
            [102, 27, 3.2],
            [24, 62, 2.8],
          ])
        : null}
    </G>
  );
}

/* ============================================================================
 * 6. SILVER OLIVE (Olea europaea)
 * Pale gnarled braided twin-facet trunk splitting into an open wide V with
 * visible sky negative-space between limbs, topped by airy tufted silver-sage
 * lance-leaf clusters hung with petite chartreuse & deep-plum olive pairs.
 * ============================================================================ */

function renderOlive({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);
  const paleBark = mixHex(bark.light, '#EAE3D6', 0.35);
  const plumOlive =
    cultivarTier === 'golden' ? '#7A4C58' : cultivarTier === 'moonlit' ? '#4B4B85' : '#5A3A64';
  const plumHighlight = mixHex(plumOlive, '#D4B5E0', 0.4);

  const renderOlivePair = (cx: number, cy: number, flipPlum: boolean) => {
    const leftFill = flipPlum ? plumOlive : palette.bloomColor;
    const leftHi = flipPlum ? plumHighlight : palette.bloomLight;
    const rightFill = flipPlum ? palette.bloomColor : plumOlive;
    const rightHi = flipPlum ? palette.bloomLight : plumHighlight;
    return (
      <G>
        <Polygon
          points={`${cx - 3.2},${cy - 2.6} ${cx - 0.8},${cy} ${cx - 3.2},${cy + 3} ${cx - 5.6},${cy}`}
          fill={leftFill}
        />
        <Polygon
          points={`${cx - 3.2},${cy - 2.6} ${cx - 3.2},${cy + 3} ${cx - 5.6},${cy}`}
          fill={leftHi}
        />
        <Polygon
          points={`${cx + 3},${cy - 1.8} ${cx + 5.4},${cy + 0.8} ${cx + 3},${cy + 3.8} ${cx + 0.6},${cy + 0.8}`}
          fill={rightFill}
        />
        <Polygon
          points={`${cx + 3},${cy - 1.8} ${cx + 3},${cy + 3.8} ${cx + 0.6},${cy + 0.8}`}
          fill={rightHi}
        />
      </G>
    );
  };

  return (
    <G>
      {/* Step 20: Mediterranean sunlit radiance halo */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 32,
            r: 26,
          })
        : null}

      {/* Step 9: Back silver-sage shadow lance clusters behind left & right V-arms */}
      {s >= 9 ? (
        <G>
          <Polygon points="15,40 27,28 45,29 52,41 36,45" fill={palette.leafShadow} />
          <Polygon points="68,40 76,27 94,28 105,39 84,45" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 1: Tapered olive pit on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="56.5,82 60,77.5 63.5,82 60,83" fill={bark.mid} />
          <Polygon points="56.5,82 60,77.5 60,83" fill={paleBark} />
        </G>
      ) : null}

      {/* Step 2: Silvery pale curved sprout */}
      {s >= 2 ? <Polygon points="58.4,83 61.6,83 60.8,71 58.2,71" fill={paleBark} /> : null}

      {/* Step 3: Twin narrow lance-shaped silver-sage cotyledons */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,75 47,72 52,77 59,78" fill={palette.leafLight} />
          <Polygon points="61,75 73,72 68,77 61,78" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Pale gnarled braided twin-facet lower trunk at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="54,83 59,83 63,67 57,67" fill={paleBark} />
          <Polygon points="59,83 66,83 61,67 56,67" fill={bark.mid} />
          <Polygon points="61,83 66,83 64,71 59,74" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Braided upper twist rising to the open-V fork crotch */}
      {s >= 5 ? (
        <G>
          <Polygon points="57,68 62,68 59,54 55,56" fill={paleBark} />
          <Polygon points="61,68 64,68 65,55 59,54" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Wide-opening left V-limb (preserves central sky negative space!) */}
      {s >= 6 ? (
        <G>
          <Polygon points="58,58 34,39 38,36 60,54" fill={paleBark} />
          <Polygon points="58,58 34,39 36,42 59,59" fill={bark.mid} />
        </G>
      ) : null}

      {/* Step 7: Wide-opening right V-limb (clean negative-space sky V in center!) */}
      {s >= 7 ? (
        <G>
          <Polygon points="60,56 84,36 87,39 62,59" fill={bark.mid} />
          <Polygon points="62,59 87,39 85,42 63,60" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 8: Secondary forked twigs extending outward from both V-limbs */}
      {s >= 8 ? (
        <G>
          <Polygon points="42,42 24,35 26,32 44,39" fill={paleBark} />
          <Polygon points="44,41 44,25 47,26 47,41" fill={bark.mid} />
          <Polygon points="78,41 96,34 94,31 76,38" fill={bark.dark} />
          <Polygon points="75,40 75,24 72,25 72,40" fill={bark.mid} />
        </G>
      ) : null}

      {/* Step 10: Left airy tufted silver-sage lance-leaf cluster */}
      {s >= 10 ? (
        <G>
          <Polygon
            points="12,38 22,29 29,34 36,24 44,33 53,35 45,42 32,40 22,44"
            fill={palette.leafPrimary}
          />
          <Polygon points="12,38 22,29 29,34 36,24 34,37 22,44" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Right airy tufted silver-sage lance-leaf cluster */}
      {s >= 11 ? (
        <G>
          <Polygon
            points="67,35 76,32 84,23 91,33 98,28 108,37 97,43 86,39 75,42"
            fill={palette.leafPrimary}
          />
          <Polygon points="67,35 76,32 84,23 86,36 75,42" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 12: Airy lower silver-sage shadow lance tufts */}
      {s >= 12 ? (
        <G>
          <Polygon points="20,44 33,39 46,42 36,47" fill={palette.leafShadow} />
          <Polygon points="74,42 87,39 99,43 85,47" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Dual crowning lance-leaf crests (keeping airy sky gap above the V!) */}
      {s >= 13 ? (
        <G>
          <Polygon points="31,26 39,16 47,22 54,15 56,27 42,29" fill={palette.leafLight} />
          <Polygon points="64,27 67,15 74,22 82,16 90,26 77,29" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 14: 1st petite chartreuse & plum olive pair beneath left V-bough */}
      {s >= 14 ? renderOlivePair(29, 44, false) : null}

      {/* Step 15: Sunlit upper lance-leaf wisps framing the airy Mediterranean crown */}
      {s >= 15 ? (
        <G>
          <Polygon points="39,16 47,22 44,29 36,24" fill={palette.leafPrimary} />
          <Polygon points="67,15 74,22 71,29 64,27" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 16: 2nd petite deep-plum & chartreuse olive pair beneath right V-bough */}
      {s >= 16 ? renderOlivePair(90, 44, true) : null}

      {/* Step 17: 3rd & 4th olive pairs tucked inside upper silver-sage tufts */}
      {s >= 17 ? (
        <G>
          {renderOlivePair(45, 31, true)}
          {renderOlivePair(75, 30, false)}
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° shimmering silver rim blades */}
      {s >= 18 ? (
        <G>
          <Polygon points="12,38 22,29 27,33 17,39" fill="#DCEEE3" fillOpacity={0.75} />
          <Polygon points="31,26 39,16 44,21 36,26" fill="#DCEEE3" fillOpacity={0.8} />
          <Polygon points="64,27 67,15 72,21 68,26" fill="#DCEEE3" fillOpacity={0.7} />
        </G>
      ) : null}

      {/* Step 19: Luminous pale-silver crown tips */}
      {s >= 19 ? (
        <G>
          <Polygon points="54,15 57,19 53,22 50,18" fill={palette.bloomLight} />
          <Polygon points="82,16 85,20 81,23 78,19" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 20: Floating sunlit Mediterranean motes */}
      {s >= 20
        ? renderFloatingMotes(cultivarTier, palette, isThumb, [
            [60, 18, 3.0],
            [18, 20, 2.8],
            [102, 20, 3.0],
          ])
        : null}
    </G>
  );
}

/* ============================================================================
 * 7. WEEPING WISTERIA (Wisteria floribunda)
 * Twisted dark-wood pergola trunk arching overhead into an overhanging canopy,
 * draped with 5 vertical tapering curtains of diamond-chained violet, lilac,
 * and pearl-white pendant racemes cascading dramatically down past the leaves!
 * ============================================================================ */

function renderWisteria({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);
  const lilac = mixHex(palette.bloomColor, palette.bloomLight, 0.48);
  const pearl = mixHex(palette.bloomLight, '#FFFFFF', 0.6);

  const renderDiamond = (cx: number, topY: number, halfW: number, h: number, fill: string) => (
    <Polygon
      points={`${cx},${topY} ${cx + halfW},${topY + h * 0.5} ${cx},${topY + h} ${cx - halfW},${topY + h * 0.5}`}
      fill={fill}
    />
  );

  return (
    <G>
      {/* Step 20: Violet pergola radiance halo */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 34,
            r: 28,
          })
        : null}

      {/* Step 9: Deep emerald overhanging pergola shadow canopy */}
      {s >= 9 ? (
        <Polygon points="18,33 34,20 86,20 103,33 94,38 26,38" fill={palette.leafShadow} />
      ) : null}

      {/* Step 1: Velvety wisteria pod seed on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="55,82 60,78 65,81 61,83" fill={bark.mid} />
          <Polygon points="55,82 60,78 60,83" fill={bark.light} />
        </G>
      ) : null}

      {/* Step 2: Twining wisteria tendril sprout */}
      {s >= 2 ? <Polygon points="58.5,83 61.5,83 63,71 60,71" fill={palette.leafPrimary} /> : null}

      {/* Step 3: Twin compound-style seedling leaflets */}
      {s >= 3 ? (
        <G>
          <Polygon points="60,75 50,71 53,77 60,78" fill={palette.leafLight} />
          <Polygon points="62,74 72,70 69,76 62,77" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Twisted dark-wood lower pergola trunk at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="55,83 60,83 56,64 51,66" fill={bark.light} />
          <Polygon points="60,83 65,83 60,64 56,64" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 5: Climbing twisted mid-trunk curving up toward overhead arch */}
      {s >= 5 ? (
        <G>
          <Polygon points="51,66 56,64 54,45 48,47" fill={bark.mid} />
          <Polygon points="56,64 60,64 57,44 54,45" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Overhead arching pergola beam limb */}
      {s >= 6 ? <Polygon points="49,47 54,45 64,29 56,28" fill={bark.mid} /> : null}

      {/* Step 7: Wide overhanging left & right pergola trellis arms */}
      {s >= 7 ? (
        <G>
          <Polygon points="57,33 20,33 23,29 58,28" fill={bark.light} />
          <Polygon points="58,28 99,31 96,35 57,33" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 8: Secondary vine twist hugging trunk + upper crown branch */}
      {s >= 8 ? (
        <G>
          <Polygon points="57,74 52,61 55,59 61,72" fill={bark.light} />
          <Polygon points="44,29 60,22 79,27 60,29" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 10: Left overhanging emerald pergola canopy */}
      {s >= 10 ? (
        <G>
          <Polygon points="14,33 25,21 48,17 61,27 52,35 22,36" fill={palette.leafPrimary} />
          <Polygon points="14,33 25,21 48,17 44,30 22,36" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 11: Right overhanging emerald pergola canopy */}
      {s >= 11 ? (
        <G>
          <Polygon points="59,27 72,17 95,21 106,33 97,36 67,35" fill={palette.leafPrimary} />
          <Polygon points="78,27 106,33 97,36 74,35" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 12: Crowning arched emerald pergola roof */}
      {s >= 12 ? (
        <G>
          <Polygon points="32,22 50,14 72,14 88,22 72,28 48,28" fill={palette.leafPrimary} />
          <Polygon points="32,22 50,14 62,14 58,28 48,28" fill={palette.leafLight} />
        </G>
      ) : null}

      {/* Step 13: Curtain 1 (Far-left x=23) & Curtain 5 (Far-right x=96) upper violet chains */}
      {s >= 13 ? (
        <G>
          {renderDiamond(23, 33, 4.6, 10, palette.bloomColor)}
          {renderDiamond(23, 41, 3.8, 9, lilac)}
          {renderDiamond(96, 33, 4.6, 10, palette.bloomColor)}
          {renderDiamond(96, 41, 3.8, 9, lilac)}
        </G>
      ) : null}

      {/* Step 14: Curtain 2 (Inner-left x=39) dramatic tapering diamond waterfall */}
      {s >= 14 ? (
        <G>
          {renderDiamond(39, 32, 5.2, 11, palette.bloomColor)}
          {renderDiamond(39, 41, 4.4, 10, lilac)}
          {renderDiamond(39, 49, 3.6, 9, palette.bloomLight)}
          {renderDiamond(39, 57, 2.8, 8, pearl)}
        </G>
      ) : null}

      {/* Step 15: Curtain 4 (Inner-right x=81) dramatic tapering diamond waterfall */}
      {s >= 15 ? (
        <G>
          {renderDiamond(81, 32, 5.2, 11, palette.bloomColor)}
          {renderDiamond(81, 41, 4.4, 10, lilac)}
          {renderDiamond(81, 49, 3.6, 9, palette.bloomLight)}
          {renderDiamond(81, 57, 2.8, 8, pearl)}
        </G>
      ) : null}

      {/* Step 16: Curtain 3 (Grand Central waterfall x=65) longest cascade past leaves! */}
      {s >= 16 ? (
        <G>
          {renderDiamond(65, 31, 5.6, 11, palette.bloomColor)}
          {renderDiamond(65, 40, 4.8, 10, palette.bloomColor)}
          {renderDiamond(65, 48, 4.2, 10, lilac)}
          {renderDiamond(65, 56, 3.4, 9, palette.bloomLight)}
          {renderDiamond(65, 63, 2.8, 8, pearl)}
        </G>
      ) : null}

      {/* Step 17: Lower lilac & pearl tips completing Curtains 1 & 5 (all 5 waterfalls!) */}
      {s >= 17 ? (
        <G>
          {renderDiamond(23, 48, 3.2, 8.5, palette.bloomLight)}
          {renderDiamond(23, 55, 2.6, 7.5, pearl)}
          {renderDiamond(96, 48, 3.2, 8.5, palette.bloomLight)}
          {renderDiamond(96, 55, 2.6, 7.5, pearl)}
        </G>
      ) : null}

      {/* Step 18: Crisp top-left 315° sunlit emerald rim & top raceme highlights */}
      {s >= 18 ? (
        <G>
          <Polygon points="16,32 32,20 52,14 42,22 21,34" fill="#A6E6C3" fillOpacity={0.55} />
          <Polygon points="39,32 39,43 33.8,37.5" fill={palette.bloomLight} fillOpacity={0.75} />
          <Polygon points="65,31 65,42 59.4,36.5" fill={palette.bloomLight} fillOpacity={0.75} />
        </G>
      ) : null}

      {/* Step 19: Glowing pearl-white pendant glints at the tips of the weeping curtains */}
      {s >= 19 ? (
        <G>
          {renderDiamond(39, 63, 2.6, 6.5, pearl)}
          {renderDiamond(81, 63, 2.6, 6.5, pearl)}
          {renderDiamond(65, 69, 2.6, 6.5, pearl)}
        </G>
      ) : null}

      {/* Step 20: Drifting lilac-pearl motes */}
      {s >= 20
        ? renderFloatingMotes(cultivarTier, palette, isThumb, [
            [16, 48, 2.8],
            [104, 48, 2.8],
            [52, 11, 3.0],
          ])
        : null}
    </G>
  );
}

/* ============================================================================
 * 8. GOLDEN GINKGO (Ginkgo biloba)
 * Slender pale-ash trunk with symmetrical upturned V-branches bearing
 * unmistakable wedge-shaped pleated 2-facet cleft golden-amber fan leaves
 * and 2 drifting origami gold fans at Stage 19-20.
 * ============================================================================ */

function renderGinkgo({
  step: s,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: BotanicalRenderProps): React.ReactNode {
  const bark = resolveBarkTones(palette.stemColor);
  const ashLight = mixHex(bark.light, '#EAE4DA', 0.42);
  const ashMid = mixHex(bark.mid, '#C9BEB0', 0.25);

  /**
   * Unmistakable wedge-shaped pleated 2-facet cleft ginkgo fan leaf.
   * Anchored at its petiole stem `(bx, by)`, flaring upward at tilt angle `tiltX`
   * with a crisp V-cleft notch at the top center!
   */
  const renderGinkgoFan = (
    bx: number,
    by: number,
    span: number,
    height: number,
    tiltX: number,
    leftFill: string,
    rightFill: string,
  ) => {
    const cx = bx + tiltX;
    const topY = by - height;
    const notchY = topY + Math.max(3.6, height * 0.28);
    const leftOuterX = cx - span;
    const leftOuterY = topY + height * 0.16;
    const leftPeakX = cx - span * 0.42;
    const rightPeakX = cx + span * 0.42;
    const rightOuterX = cx + span;
    const rightOuterY = topY + height * 0.16;

    return (
      <G>
        <Polygon
          points={`${bx},${by} ${leftOuterX},${leftOuterY} ${leftPeakX},${topY} ${cx},${notchY}`}
          fill={leftFill}
        />
        <Polygon
          points={`${bx},${by} ${cx},${notchY} ${rightPeakX},${topY} ${rightOuterX},${rightOuterY}`}
          fill={rightFill}
        />
      </G>
    );
  };

  return (
    <G>
      {/* Step 20: Golden origami radiance halo */}
      {s >= 20
        ? renderCrownHalo({
            cultivarTier,
            palette,
            isThumb,
            isHero,
            cx: 60,
            cy: 33,
            r: 27,
          })
        : null}

      {/* Step 8: Deep warm-amber backing shadow fans behind the lower V-tips */}
      {s >= 8 ? (
        <G>
          <Polygon points="34,48 17,36 25,34 30,38 35,34 43,36" fill={palette.leafShadow} />
          <Polygon points="86,48 77,36 85,34 90,38 95,34 103,36" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 1: Plump pale-gold ginkgo nut on soil crown (60, 82) */}
      {s >= 1 ? (
        <G>
          <Polygon points="56.5,82 60,77.5 63.5,82 60,83" fill={palette.bloomColor} />
          <Polygon points="56.5,82 60,77.5 60,83" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 2: Slender pale-ash shoot rising vertically */}
      {s >= 2 ? <Polygon points="58.6,83 61.4,83 61.1,71 58.9,71" fill={ashLight} /> : null}

      {/* Step 3: Twin mini golden fan-shaped cotyledons */}
      {s >= 3 ? (
        <G>
          <Polygon points="59,75 49,71 53,77 59,78" fill={palette.leafLight} />
          <Polygon points="61,75 71,71 67,77 61,78" fill={palette.leafPrimary} />
        </G>
      ) : null}

      {/* Step 4: Slender pale-ash lower trunk anchored at (60, 83) */}
      {s >= 4 ? (
        <G>
          <Polygon points="56,83 60,83 60,60 57.2,60" fill={ashLight} />
          <Polygon points="60,83 64,83 62.8,60 60,60" fill={ashMid} />
        </G>
      ) : null}

      {/* Step 5: Slender central pale-ash upper trunk */}
      {s >= 5 ? (
        <G>
          <Polygon points="57.2,61 60,61 60,36 58,36" fill={ashLight} />
          <Polygon points="60,61 62.8,61 62,36 60,36" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 6: Lower symmetrical upturned V-branches (crisp 45° symmetry) */}
      {s >= 6 ? (
        <G>
          <Polygon points="58.5,58 34,44 36,41 60,54" fill={ashLight} />
          <Polygon points="61.5,58 86,44 84,41 60,54" fill={ashMid} />
        </G>
      ) : null}

      {/* Step 7: Upper symmetrical upturned V-branches */}
      {s >= 7 ? (
        <G>
          <Polygon points="58.5,45 41,29 43.5,27 60,41" fill={ashLight} />
          <Polygon points="61.5,45 79,29 76.5,27 60,41" fill={bark.dark} />
        </G>
      ) : null}

      {/* Step 9: Lower-left pleated cleft golden fan leaf */}
      {s >= 9 ? renderGinkgoFan(34, 49, 15, 16, -6, palette.leafLight, palette.leafPrimary) : null}

      {/* Step 10: Lower-right pleated cleft golden fan leaf */}
      {s >= 10 ? renderGinkgoFan(86, 49, 15, 16, 6, palette.leafLight, palette.leafPrimary) : null}

      {/* Step 11: Upper-left pleated cleft golden fan leaf */}
      {s >= 11 ? renderGinkgoFan(41, 36, 15, 16, -4, palette.leafLight, palette.leafPrimary) : null}

      {/* Step 12: Upper-right pleated cleft golden fan leaf + shadow undersides */}
      {s >= 12 ? (
        <G>
          {renderGinkgoFan(79, 36, 15, 16, 4, palette.leafLight, palette.leafPrimary)}
          <Polygon points="44,44 59,51 54,54 41,47" fill={palette.leafShadow} />
          <Polygon points="76,44 61,51 66,54 79,47" fill={palette.leafShadow} />
        </G>
      ) : null}

      {/* Step 13: Crowning apex giant pleated cleft golden fan leaf */}
      {s >= 13 ? renderGinkgoFan(60, 32, 18, 18, 0, palette.leafLight, palette.leafPrimary) : null}

      {/* Step 14: Symmetrical inner lower golden fan pair flanking the V-crotch */}
      {s >= 14 ? (
        <G>
          {renderGinkgoFan(49, 52, 10, 12, -2, palette.leafLight, palette.leafShadow)}
          {renderGinkgoFan(71, 52, 10, 12, 2, palette.leafPrimary, palette.leafShadow)}
        </G>
      ) : null}

      {/* Step 15: Layered mid-crown overlapping cleft golden fans */}
      {s >= 15 ? (
        <G>
          {renderGinkgoFan(49, 39, 11, 13, -1, palette.leafLight, palette.leafPrimary)}
          {renderGinkgoFan(71, 39, 11, 13, 1, palette.leafLight, palette.leafPrimary)}
        </G>
      ) : null}

      {/* Step 16: Luminous honey-gold inner pleats across the primary fans */}
      {s >= 16 ? (
        <G>
          <Polygon points="34,47 22,38 28,37 30,40" fill={palette.bloomColor} />
          <Polygon points="86,47 90,40 93,37 98,38" fill={palette.bloomColor} />
          <Polygon points="60,31 50,21 56,20 60,23" fill={palette.bloomColor} />
        </G>
      ) : null}

      {/* Step 17: Crisp pale-gold origami crease highlights */}
      {s >= 17 ? (
        <G>
          <Polygon points="60,31 53,16 60,20" fill={palette.bloomLight} fillOpacity={0.85} />
          <Polygon points="41,36 31,22 37,25" fill={palette.bloomLight} fillOpacity={0.8} />
          <Polygon points="79,36 77,22 83,25" fill={palette.bloomLight} fillOpacity={0.75} />
        </G>
      ) : null}

      {/* Step 18: Top-left 315° sunlit golden rim bevels on upper-left fans */}
      {s >= 18 ? (
        <G>
          <Polygon points="22,23 31,20 36,24 27,27" fill={palette.bloomLight} fillOpacity={0.85} />
          <Polygon points="42,17 53,14 57,19 47,21" fill={palette.bloomLight} fillOpacity={0.9} />
        </G>
      ) : null}

      {/* Step 19: 1st drifting origami gold cleft fan leaf (left breeze) */}
      {s >= 19 ? (
        <G>
          {renderGinkgoFan(22, 68, 6.2, 6.8, -2, palette.bloomLight, palette.bloomColor)}
          <Polygon points="60,14 62.5,17.5 60,20 57.5,17.5" fill={palette.bloomLight} />
        </G>
      ) : null}

      {/* Step 20: 2nd drifting origami gold cleft fan leaf (right breeze) + motes */}
      {s >= 20 ? (
        <G>
          {renderGinkgoFan(97, 63, 6.2, 6.8, 2, palette.leafLight, palette.bloomColor)}
          {renderFloatingMotes(cultivarTier, palette, isThumb, [
            [20, 22, 3.0],
            [100, 22, 3.0],
            [60, 10, 2.8],
          ])}
        </G>
      ) : null}
    </G>
  );
}

/* ============================================================================
 * Public Tree Species Dispatcher
 * ============================================================================ */

// Pure SVG renderer dispatch module (intentionally exports species IDs + render helper)
// eslint-disable-next-line react-refresh/only-export-components
export function renderTreeSpecies(
  speciesId: TreeSpeciesId,
  props: BotanicalRenderProps,
): React.ReactNode {
  const safeStep = Math.max(0, Math.min(20, Math.round(props.step)));
  if (safeStep <= 0) return null;

  const normalizedProps: BotanicalRenderProps = {
    ...props,
    step: safeStep,
  };

  switch (speciesId) {
    case 'maple':
      return renderMaple(normalizedProps);
    case 'sakura':
      return renderSakura(normalizedProps);
    case 'pine':
      return renderPine(normalizedProps);
    case 'bonsai':
      return renderBonsai(normalizedProps);
    case 'citrus':
      return renderCitrus(normalizedProps);
    case 'olive':
      return renderOlive(normalizedProps);
    case 'wisteria':
      return renderWisteria(normalizedProps);
    case 'ginkgo':
      return renderGinkgo(normalizedProps);
  }
}
