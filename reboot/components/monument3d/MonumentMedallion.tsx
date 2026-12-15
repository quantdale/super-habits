import React, { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import type { MonumentMeta, MonumentSilhouetteKind } from '@/reboot/progression/almanacCatalog';
import { MONO_FONT } from '@/reboot/theme';

export type MonumentMedallionProps = {
  monument: MonumentMeta;
  size?: number;
  locked?: boolean;
  festivalYearBadge?: string | number | null;
  structuralStage?: number;
  embellishmentTier?: number;
};

type MedallionPalette = {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  skyFacet: string;
  sunCore: string;
  sunHalo: string;
  hillFar: string;
  hillNear: string;
  islandTopLit: string;
  islandTopShade: string;
  islandCliffLit: string;
  islandCliffMid: string;
  islandCliffDeep: string;
  wallLit: string;
  wallMid: string;
  wallShade: string;
  accentLit: string;
  accentBase: string;
  accentDeep: string;
  secondaryLit: string;
  secondaryBase: string;
  secondaryDeep: string;
  windowDark: string;
  windowGlow: string;
  stroke: string;
  strokeOpacity: number;
  frameStroke: string;
  frameOuter: string;
  foliageLit: string;
  foliageDeep: string;
  waterLit: string;
  waterDeep: string;
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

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
  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [140, 152, 168];
}

function toHex(r: number, g: number, b: number): string {
  const rr = clamp(Math.round(r), 0, 255).toString(16).padStart(2, '0');
  const gg = clamp(Math.round(g), 0, 255).toString(16).padStart(2, '0');
  const bb = clamp(Math.round(b), 0, 255).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const ratio = clamp(t, 0, 1);
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * ratio, g1 + (g2 - g1) * ratio, b1 + (b2 - b1) * ratio);
}

function lightenHex(hex: string, amount: number): string {
  return mixHex(hex, '#FFFBF2', amount);
}

function darkenHex(hex: string, amount: number): string {
  return mixHex(hex, '#1A2136', amount);
}

function createBlueprintPalette(): MedallionPalette {
  return {
    skyTop: '#EAF0F6',
    skyMid: '#DFE8F2',
    skyBottom: '#D2DFEC',
    skyFacet: '#C5D5E6',
    sunCore: '#F4F8FC',
    sunHalo: '#DCE7F3',
    hillFar: '#CAD7E5',
    hillNear: '#BDCDE0',
    islandTopLit: '#C1CFDF',
    islandTopShade: '#ADBED1',
    islandCliffLit: '#A5B6CA',
    islandCliffMid: '#8EA3BA',
    islandCliffDeep: '#768CA5',
    wallLit: '#CFDCE9',
    wallMid: '#BCCBDB',
    wallShade: '#A4B6CA',
    accentLit: '#B3C5D8',
    accentBase: '#95ACC5',
    accentDeep: '#7892AF',
    secondaryLit: '#C0D0E1',
    secondaryBase: '#A1B6CD',
    secondaryDeep: '#839BB5',
    windowDark: '#6A829D',
    windowGlow: '#DCE7F2',
    stroke: '#5C7491',
    strokeOpacity: 0.42,
    frameStroke: '#B5C6D8',
    frameOuter: '#C6D4E3',
    foliageLit: '#B2C4D6',
    foliageDeep: '#8FA5BC',
    waterLit: '#C2D3E4',
    waterDeep: '#9FB5CC',
  };
}

function createUnlockedPalette(
  monument: MonumentMeta,
  stageRatio: number | null,
  embellishmentTier: number,
): MedallionPalette {
  const accent = monument.accentHex;
  const secondary = monument.secondaryHex;
  const sky = monument.skyHex;

  // Shift atmosphere across dawn -> sunlit -> golden hour when structuralStage is provided
  let skyTop = mixHex(sky, secondary, 0.16);
  let skyMid = sky;
  let skyBottom = mixHex(sky, '#FFF8EC', 0.48);
  let sunCore = '#FFF9EA';
  let sunHalo = mixHex(sky, '#FFE5AE', 0.55);

  if (stageRatio !== null) {
    if (stageRatio < 0.35) {
      const mist = 1 - stageRatio / 0.35;
      skyTop = mixHex(skyTop, '#DCE8F4', mist * 0.42);
      skyMid = mixHex(skyMid, '#EBF2F8', mist * 0.35);
      skyBottom = mixHex(skyBottom, '#F5F8FC', mist * 0.28);
    } else if (stageRatio > 0.65) {
      const warmth = (stageRatio - 0.65) / 0.35;
      skyTop = mixHex(skyTop, mixHex(accent, '#F4B66A', 0.62), warmth * 0.24);
      skyMid = mixHex(skyMid, '#FDE7C3', warmth * 0.34);
      skyBottom = mixHex(skyBottom, '#FFF0CC', warmth * 0.45);
      sunCore = '#FFFDF2';
      sunHalo = mixHex('#FFE09E', secondary, 0.25);
    }
  }

  const warmGlow = embellishmentTier >= 2 ? '#FFE58F' : '#F8D488';

  return {
    skyTop,
    skyMid,
    skyBottom,
    skyFacet: mixHex(sky, accent, 0.14),
    sunCore,
    sunHalo,
    hillFar: mixHex(sky, secondary, 0.28),
    hillNear: mixHex(sky, accent, 0.2),
    islandTopLit: mixHex('#93BE8A', secondary, 0.32),
    islandTopShade: mixHex('#6D9D6D', secondary, 0.26),
    islandCliffLit: '#C2A88B',
    islandCliffMid: '#9B826A',
    islandCliffDeep: '#6E5B4C',
    wallLit: mixHex('#FCF7ED', sky, 0.14),
    wallMid: mixHex('#EAE0CE', secondary, 0.14),
    wallShade: mixHex('#C9BCA6', accent, 0.12),
    accentLit: lightenHex(accent, 0.22),
    accentBase: accent,
    accentDeep: darkenHex(accent, 0.28),
    secondaryLit: lightenHex(secondary, 0.24),
    secondaryBase: secondary,
    secondaryDeep: darkenHex(secondary, 0.28),
    windowDark: darkenHex(accent, 0.56),
    windowGlow: warmGlow,
    stroke: darkenHex(accent, 0.52),
    strokeOpacity: 0.22,
    frameStroke: mixHex(secondary, '#E8DAC2', 0.5),
    frameOuter: mixHex(accent, '#D5C3A8', 0.68),
    foliageLit: mixHex('#5EA670', secondary, 0.22),
    foliageDeep: mixHex('#35724F', secondary, 0.18),
    waterLit: mixHex('#6AC4D4', secondary, 0.28),
    waterDeep: mixHex('#2E87A3', accent, 0.18),
  };
}

/**
 * Renders one of the 28 distinct low-poly architectural silhouettes in almanacCatalog.ts.
 * Coordinates rest on the floating island terrace at y=68 and rise toward y=16..26.
 */
function MonumentArchitecture({
  kind,
  p,
  glowBoost,
}: {
  kind: MonumentSilhouetteKind;
  p: MedallionPalette;
  glowBoost: boolean;
}) {
  const s = p.stroke;
  const so = p.strokeOpacity;
  const sw = 0.55;
  const winFill = glowBoost ? p.windowGlow : p.windowDark;

  switch (kind) {
    case 'pavilion':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Terraced plinth & steps */}
          <Polygon points="23,68 77,68 74,63 26,63" fill={p.wallMid} />
          <Polygon points="28,63 72,63 70,59 30,59" fill={p.wallLit} />
          {/* Inner sanctuary shadow & glowing hearth arch */}
          <Rect x="34" y="42" width="32" height="17" fill={p.wallShade} />
          <Path d="M44,59 L44,49 Q50,43 56,49 L56,59 Z" fill={p.windowDark} />
          <Circle cx="50" cy="52" r="2.2" fill={p.windowGlow} stroke="none" />
          {/* Four fluted colonnade pillars */}
          <Rect x="30" y="41" width="4.2" height="18" fill={p.wallLit} />
          <Rect x="40" y="41" width="3.8" height="18" fill={p.wallLit} />
          <Rect x="56.2" y="41" width="3.8" height="18" fill={p.wallMid} />
          <Rect x="65.8" y="41" width="4.2" height="18" fill={p.wallMid} />
          {/* Entablature frieze */}
          <Rect x="27" y="38.5" width="46" height="3.2" fill={p.secondaryLit} />
          {/* Broad pitched terracotta roof (top-left lit) */}
          <Polygon points="21,40 50,25 50,39" fill={p.accentLit} />
          <Polygon points="50,25 79,40 50,39" fill={p.accentDeep} />
          <Polygon points="30,39 50,28.5 70,39" fill={p.accentBase} />
          {/* Summit finial & fluttering pennant */}
          <Line x1="50" y1="25" x2="50" y2="17" stroke={p.secondaryDeep} strokeWidth={1.1} />
          <Polygon points="50,17.5 60,20 50,22.8" fill={p.secondaryBase} />
        </G>
      );

    case 'spire':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Base cloister & nave */}
          <Polygon points="26,68 74,68 71,57 29,57" fill={p.wallMid} />
          <Polygon points="26,68 50,68 50,57 29,57" fill={p.wallLit} />
          {/* Lower steep gable eaves */}
          <Polygon points="22,58 50,42 50,58" fill={p.accentLit} />
          <Polygon points="50,42 78,58 50,58" fill={p.accentDeep} />
          {/* Middle tiered timber/stone story */}
          <Polygon points="33,50 50,31 50,50" fill={p.accentBase} />
          <Polygon points="50,31 67,50 50,50" fill={p.accentDeep} />
          {/* Soaring needle spire */}
          <Polygon points="41,38 50,15 50,38" fill={p.secondaryLit} />
          <Polygon points="50,15 59,38 50,38" fill={p.secondaryDeep} />
          {/* Central rose window & portal */}
          <Circle cx="50" cy="46" r="3.2" fill={p.windowGlow} />
          <Path d="M46.5,68 L46.5,58 Q50,54 53.5,58 L53.5,68 Z" fill={p.windowDark} />
          {/* Subtle dragon-prow/finial wing accents */}
          <Polygon points="22,58 19,54 25,56" fill={p.secondaryBase} />
          <Polygon points="78,58 81,54 75,56" fill={p.secondaryDeep} />
        </G>
      );

    case 'dome':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Left & right whitewashed terrace chapels */}
          <Rect x="22" y="51" width="18" height="17" fill={p.wallLit} />
          <Rect x="60" y="53" width="18" height="15" fill={p.wallMid} />
          {/* Flanking small faceted domes */}
          <Path d="M23,51 Q31,38 39,51 Z" fill={p.accentLit} />
          <Path d="M31,42 Q35,44 39,51 L31,51 Z" fill={p.accentBase} />
          <Path d="M61,53 Q69,41 77,53 Z" fill={p.secondaryBase} />
          <Path d="M69,44 Q73,46 77,53 L69,53 Z" fill={p.secondaryDeep} />
          {/* Central elevated rotunda body */}
          <Rect x="36" y="42" width="14" height="26" fill={p.wallLit} />
          <Rect x="50" y="42" width="14" height="26" fill={p.wallMid} />
          {/* Grand central faceted dome */}
          <Path d="M35,42 Q35,23 50,23 L50,42 Z" fill={p.accentLit} />
          <Path d="M50,23 Q65,23 65,42 L50,42 Z" fill={p.accentDeep} />
          <Polygon points="44,42 50,23.5 56,42" fill={p.accentBase} />
          {/* Finial spire */}
          <Line x1="50" y1="23" x2="50" y2="17" stroke={p.secondaryBase} strokeWidth={1.3} />
          <Circle cx="50" cy="18.5" r="1.5" fill={p.secondaryLit} />
          {/* Arched doorways & stepped stairs */}
          <Path d="M46,68 L46,56 Q50,52 54,56 L54,68 Z" fill={p.windowDark} />
          <Path d="M28,68 L28,60 Q31,57 34,60 L34,68 Z" fill={winFill} />
          <Path d="M66,68 L66,61 Q69,58 72,61 L72,68 Z" fill={winFill} />
        </G>
      );

    case 'ziggurat':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Tier 1 (broadest base) */}
          <Polygon points="20,68 50,68 50,57 24,57" fill={p.accentLit} />
          <Polygon points="50,68 80,68 76,57 50,57" fill={p.accentDeep} />
          {/* Tier 2 */}
          <Polygon points="26,57 50,57 50,47 30,47" fill={p.wallLit} />
          <Polygon points="50,57 74,57 70,47 50,47" fill={p.wallShade} />
          {/* Tier 3 */}
          <Polygon points="32,47 50,47 50,37 36,37" fill={p.accentLit} />
          <Polygon points="50,47 68,47 64,37 50,37" fill={p.accentDeep} />
          {/* Tier 4 summit terrace */}
          <Polygon points="38,37 50,37 50,29 41,29" fill={p.wallLit} />
          <Polygon points="50,37 62,37 59,29 50,29" fill={p.wallMid} />
          {/* Glazed summit sanctuary shrine */}
          <Rect x="43" y="21.5" width="7" height="7.5" fill={p.secondaryLit} />
          <Rect x="50" y="21.5" width="7" height="7.5" fill={p.secondaryDeep} />
          <Rect x="48" y="24" width="4" height="5" fill={p.windowGlow} />
          {/* Monumental central ascending stairway */}
          <Polygon points="44.5,68 55.5,68 53,29 47,29" fill={p.wallLit} />
          <Line x1="46.5" y1="59" x2="53.5" y2="59" stroke={p.wallShade} strokeWidth={0.9} />
          <Line x1="47" y1="51" x2="53" y2="51" stroke={p.wallShade} strokeWidth={0.9} />
          <Line x1="47.5" y1="43" x2="52.5" y2="43" stroke={p.wallShade} strokeWidth={0.9} />
          <Line x1="48" y1="35" x2="52" y2="35" stroke={p.wallShade} strokeWidth={0.9} />
        </G>
      );

    case 'glasshouse':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stone conservatory plinth */}
          <Rect x="22" y="62" width="56" height="6" fill={p.wallMid} />
          <Rect x="22" y="62" width="28" height="6" fill={p.wallLit} />
          {/* Side glass conservatory wings */}
          <Polygon points="24,62 24,47 36,42 36,62" fill={p.secondaryLit} fillOpacity={0.82} />
          <Polygon points="64,62 64,42 76,47 76,62" fill={p.secondaryBase} fillOpacity={0.82} />
          {/* Lush botanical canopy visible behind glass */}
          <Polygon points="35,62 44,44 52,62" fill={p.foliageLit} stroke="none" />
          <Polygon points="46,62 56,41 65,62" fill={p.foliageDeep} stroke="none" />
          <Polygon points="26,62 31,51 37,62" fill={p.foliageLit} stroke="none" />
          <Polygon points="63,62 69,50 74,62" fill={p.foliageDeep} stroke="none" />
          {/* Faceted crystal dome vault */}
          <Polygon
            points="35,62 35,41 42,27 50,21 50,62"
            fill={p.wallLit}
            fillOpacity={0.55}
            stroke={p.accentBase}
            strokeOpacity={0.85}
            strokeWidth={0.9}
          />
          <Polygon
            points="50,62 50,21 58,27 65,41 65,62"
            fill={p.secondaryLit}
            fillOpacity={0.48}
            stroke={p.accentDeep}
            strokeOpacity={0.85}
            strokeWidth={0.9}
          />
          {/* Crystal mullions & sunlit glass reflection */}
          <Line x1="42" y1="27" x2="42" y2="62" stroke={p.accentBase} strokeWidth={0.8} />
          <Line x1="58" y1="27" x2="58" y2="62" stroke={p.accentDeep} strokeWidth={0.8} />
          <Line x1="35" y1="41" x2="65" y2="41" stroke={p.accentBase} strokeWidth={0.8} />
          <Polygon
            points="43,39 48,25 49.5,25 45.5,39"
            fill="#FFFFFF"
            opacity={0.45}
            stroke="none"
          />
          {/* Ironwork finial */}
          <Line x1="50" y1="21" x2="50" y2="15.5" stroke={p.accentDeep} strokeWidth={1.1} />
          <Circle cx="50" cy="17" r="1.4" fill={p.secondaryLit} />
        </G>
      );

    case 'tower':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Flared stone bastion footing */}
          <Polygon points="34,68 66,68 61,59 39,59" fill={p.wallMid} />
          <Polygon points="34,68 50,68 50,59 39,59" fill={p.wallLit} />
          {/* Tall tapering tower shaft */}
          <Polygon points="40,59 50,59 50,31 43,31" fill={p.wallLit} />
          <Polygon points="50,59 60,59 57,31 50,31" fill={p.wallShade} />
          {/* Accent banding stripes */}
          <Polygon points="41.4,48 50,48 50,42.5 42,42.5" fill={p.accentLit} />
          <Polygon points="50,48 58.6,48 58,42.5 50,42.5" fill={p.accentDeep} />
          {/* Observation gallery balcony */}
          <Rect x="39" y="29.5" width="22" height="2.8" fill={p.secondaryBase} />
          {/* Lantern / clock chamber */}
          <Rect x="43.5" y="22.5" width="13" height="7" fill={p.windowGlow} />
          <Line x1="47.5" y1="22.5" x2="47.5" y2="29.5" stroke={p.accentDeep} strokeWidth={0.7} />
          <Line x1="52.5" y1="22.5" x2="52.5" y2="29.5" stroke={p.accentDeep} strokeWidth={0.7} />
          {/* Conical faceted cap */}
          <Polygon points="41,22.5 50,14 50,22.5" fill={p.accentLit} />
          <Polygon points="50,14 59,22.5 50,22.5" fill={p.accentDeep} />
          {/* Narrow beacon beam & doorway */}
          <Polygon
            points="56.5,24 79,19 79,29 56.5,27.5"
            fill={p.windowGlow}
            opacity={glowBoost ? 0.34 : 0.16}
            stroke="none"
          />
          <Path d="M47.5,68 L47.5,61 Q50,58.5 52.5,61 L52.5,68 Z" fill={p.windowDark} />
        </G>
      );

    case 'courtyard':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Rear arcaded courtyard facade */}
          <Rect x="29" y="34" width="42" height="24" fill={p.wallMid} />
          <Rect x="29" y="31.5" width="42" height="3" fill={p.accentBase} />
          {/* Crenellated merlons along roof */}
          <Rect x="31" y="29" width="4" height="2.5" fill={p.accentLit} />
          <Rect x="39" y="29" width="4" height="2.5" fill={p.accentLit} />
          <Rect x="48" y="28" width="4" height="3.5" fill={p.secondaryLit} />
          <Rect x="57" y="29" width="4" height="2.5" fill={p.accentDeep} />
          <Rect x="65" y="29" width="4" height="2.5" fill={p.accentDeep} />
          {/* Twin flanking U-shaped courtyard loggia wings */}
          <Polygon points="21,68 35,68 35,40 21,37" fill={p.wallLit} />
          <Polygon points="65,68 79,68 79,37 65,40" fill={p.wallShade} />
          <Polygon points="20,37.5 36,40.5 36,37.5 20,34.5" fill={p.accentLit} />
          <Polygon points="64,40.5 80,37.5 80,34.5 64,37.5" fill={p.accentDeep} />
          {/* Three courtyard horseshoe arches on rear wall */}
          <Path d="M36,56 L36,46 Q39.5,41 43,46 L43,56 Z" fill={p.windowDark} />
          <Path d="M46,56 L46,44 Q50,38.5 54,44 L54,56 Z" fill={p.windowDark} />
          <Path d="M57,56 L57,46 Q60.5,41 64,46 L64,56 Z" fill={p.windowDark} />
          {/* Inner tiled terrace & reflecting pool */}
          <Polygon points="33,68 67,68 63,56 37,56" fill={p.wallLit} />
          <Polygon points="41,66 59,66 56.5,58.5 43.5,58.5" fill={p.secondaryBase} />
          <Polygon
            points="43,64.5 54,64.5 52.5,59.5 44.5,59.5"
            fill={p.secondaryLit}
            stroke="none"
          />
          {/* Glowing central courtyard lantern/fountain */}
          <Circle cx="50" cy="50" r="1.9" fill={p.windowGlow} stroke="none" />
        </G>
      );

    case 'cliffside':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Sheer jagged cliff mass rising on left/back */}
          <Polygon points="19,68 23,31 35,20 49,26 53,68" fill={p.wallShade} />
          <Polygon points="19,68 23,31 35,20 38,44 33,68" fill={p.wallMid} />
          <Polygon points="35,20 49,26 43,48 38,44" fill={p.wallLit} />
          {/* Diagonal timber stilts bracing hanging monastery */}
          <Line x1="48" y1="68" x2="56" y2="52" stroke={p.secondaryDeep} strokeWidth={1.4} />
          <Line x1="55" y1="68" x2="65" y2="52" stroke={p.secondaryDeep} strokeWidth={1.4} />
          <Line x1="63" y1="68" x2="71" y2="53" stroke={p.secondaryDeep} strokeWidth={1.3} />
          {/* Lower cantilevered hall */}
          <Rect x="47" y="44" width="26" height="9.5" fill={p.wallLit} />
          <Polygon points="44,44.5 60,37.5 76,44.5" fill={p.accentBase} />
          <Rect x="51" y="47" width="3.5" height="4" fill={winFill} />
          <Rect x="58" y="47" width="3.5" height="4" fill={winFill} />
          <Rect x="65" y="47" width="3.5" height="4" fill={p.windowDark} />
          {/* Upper cliff sanctuary pavilion */}
          <Rect x="39" y="31" width="21" height="9" fill={p.wallLit} />
          <Polygon points="36,31.5 49.5,24 63,31.5" fill={p.accentLit} />
          <Polygon points="49.5,24 63,31.5 49.5,31.5" fill={p.accentDeep} />
          <Rect x="47.5" y="34" width="4" height="4.5" fill={p.windowGlow} />
          {/* Subtle mountain cloud wisp beneath stilts */}
          <Polygon
            points="54,64 65,61 76,64 68,67 57,67"
            fill="#FFFFFF"
            opacity={0.55}
            stroke="none"
          />
        </G>
      );

    case 'gables':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Left stepped canal house */}
          <Polygon
            points="23,66 23,37 27,37 27,32 30.5,32 30.5,27 34,27 34,32 37.5,32 37.5,37 41,37 41,66"
            fill={p.accentLit}
          />
          {/* Middle tall bell-gable canal house */}
          <Polygon points="41,66 41,33 45,33 46.5,24 53.5,24 55,33 59,33 59,66" fill={p.wallLit} />
          <Polygon points="45,33 50,21 55,33" fill={p.secondaryLit} />
          {/* Right crow-stepped canal house */}
          <Polygon
            points="59,66 59,39 63,39 63,34 66.5,34 66.5,29 70,29 70,34 73.5,34 73.5,39 77,39 77,66"
            fill={p.secondaryBase}
          />
          {/* Neat glowing window grids */}
          <Rect x="27" y="41" width="3.5" height="5" fill={winFill} />
          <Rect x="33.5" y="41" width="3.5" height="5" fill={p.windowGlow} />
          <Rect x="27" y="50" width="3.5" height="5" fill={p.windowGlow} />
          <Rect x="33.5" y="50" width="3.5" height="5" fill={winFill} />
          <Rect x="45" y="38" width="3.8" height="5.5" fill={p.windowGlow} />
          <Rect x="51.2" y="38" width="3.8" height="5.5" fill={winFill} />
          <Rect x="45" y="48" width="3.8" height="5.5" fill={winFill} />
          <Rect x="51.2" y="48" width="3.8" height="5.5" fill={p.windowGlow} />
          <Rect x="63" y="43" width="3.5" height="5" fill={p.windowGlow} />
          <Rect x="69.5" y="43" width="3.5" height="5" fill={winFill} />
          <Rect x="63" y="52" width="3.5" height="5" fill={winFill} />
          <Rect x="69.5" y="52" width="3.5" height="5" fill={p.windowGlow} />
          {/* Canal water ribbon along front edge */}
          <Rect x="21" y="65.5" width="58" height="3" fill={p.waterLit} />
          <Line
            x1="27"
            y1="67"
            x2="43"
            y2="67"
            stroke="#FFFFFF"
            strokeOpacity={0.55}
            strokeWidth={0.7}
          />
          <Line
            x1="56"
            y1="67"
            x2="70"
            y2="67"
            stroke="#FFFFFF"
            strokeOpacity={0.55}
            strokeWidth={0.7}
          />
        </G>
      );

    case 'facade':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Flanking cleft canyon rock walls */}
          <Polygon points="19,68 21,23 32,26 30,68" fill={p.accentDeep} />
          <Polygon points="70,68 68,26 79,23 81,68" fill={p.accentDeep} />
          <Polygon points="19,68 21,23 26,34 25,68" fill={p.accentBase} />
          {/* Recessed rock-cut rose temple face */}
          <Rect x="30" y="28" width="40" height="40" fill={p.accentLit} />
          <Rect x="50" y="28" width="20" height="40" fill={p.accentBase} />
          {/* Upper broken pediment & central tholos urn */}
          <Polygon points="32,39 42,32 42,39" fill={p.secondaryLit} />
          <Polygon points="58,39 58,32 68,39" fill={p.secondaryDeep} />
          <Rect x="45.5" y="30" width="9" height="12" fill={p.wallLit} />
          <Polygon points="44.5,30 50,23 55.5,30" fill={p.secondaryLit} />
          <Circle cx="50" cy="22.5" r="1.8" fill={p.secondaryBase} />
          {/* Lower classical entablature & triangular pediment */}
          <Rect x="30" y="45" width="40" height="3" fill={p.wallLit} />
          <Polygon points="35,45 50,39 65,45" fill={p.secondaryLit} />
          {/* Four carved portico columns & deep portal */}
          <Rect x="33" y="48" width="3.2" height="20" fill={p.wallLit} />
          <Rect x="41" y="48" width="3.2" height="20" fill={p.wallLit} />
          <Rect x="55.8" y="48" width="3.2" height="20" fill={p.wallMid} />
          <Rect x="63.8" y="48" width="3.2" height="20" fill={p.wallMid} />
          <Rect x="46.5" y="54" width="7" height="14" fill={p.windowDark} />
        </G>
      );

    case 'windmill':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Tapered octagonal windmill body */}
          <Polygon points="35,68 50,68 50,34 42,34" fill={p.wallLit} />
          <Polygon points="50,68 65,68 58,34 50,34" fill={p.wallShade} />
          {/* Green/accent timber gallery belt */}
          <Polygon points="37.5,54 62.5,54 61.2,50.5 38.8,50.5" fill={p.accentBase} />
          {/* Rounded domed cap */}
          <Path d="M41.5,34 Q41.5,25 50,25 Q58.5,25 58.5,34 Z" fill={p.accentLit} />
          <Path d="M50,25 Q58.5,25 58.5,34 L50,34 Z" fill={p.accentDeep} />
          {/* Door & attic window */}
          <Path d="M47,68 L47,60 Q50,57 53,60 L53,68 Z" fill={p.windowDark} />
          <Rect x="48" y="42" width="4" height="4.5" fill={p.windowGlow} />
          {/* Four bold diagonal lattice windmill sails */}
          <Polygon points="50,33 27,16 31,13 50,31" fill={p.secondaryLit} />
          <Polygon points="50,33 73,50 69,53 50,35" fill={p.secondaryDeep} />
          <Polygon points="50,33 70,14 73,18 52,35" fill={p.secondaryBase} />
          <Polygon points="50,33 30,52 27,48 48,31" fill={p.secondaryLit} />
          {/* Cross-spar hub */}
          <Line x1="28" y1="15" x2="72" y2="51" stroke={p.accentDeep} strokeWidth={1.3} />
          <Line x1="72" y1="15" x2="28" y2="51" stroke={p.accentDeep} strokeWidth={1.3} />
          <Circle cx="50" cy="33" r="2.6" fill={p.accentBase} />
        </G>
      );

    case 'lotus':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Reflecting water terrace basin */}
          <Polygon points="21,68 79,68 75,63 25,63" fill={p.waterLit} />
          <Polygon points="25,63 75,63 71,60 29,60" fill={p.wallMid} />
          {/* Back tall radiant petals */}
          <Polygon points="35,61 42,27 50,48" fill={p.wallMid} />
          <Polygon points="65,61 58,27 50,48" fill={p.wallShade} />
          {/* Central soaring apex petal */}
          <Polygon points="41,61 50,20 50,61" fill={p.wallLit} />
          <Polygon points="50,20 59,61 50,61" fill={p.wallMid} />
          {/* Sweeping outer flared petals */}
          <Polygon points="25,61 24,41 42,61" fill={p.wallLit} />
          <Polygon points="75,61 76,41 58,61" fill={p.wallShade} />
          <Polygon points="31,61 34,33 47,61" fill={p.wallLit} />
          <Polygon points="69,61 66,33 53,61" fill={p.wallMid} />
          {/* Inner glowing lotus heart */}
          <Polygon points="44,61 50,43 56,61" fill={p.accentLit} />
          <Polygon points="50,43 56,61 50,61" fill={p.accentBase} />
          <Circle cx="50" cy="54" r="2.1" fill={p.windowGlow} stroke="none" />
        </G>
      );

    case 'watermill':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stone millhouse body */}
          <Rect x="24" y="42" width="34" height="26" fill={p.wallLit} />
          <Rect x="44" y="42" width="14" height="26" fill={p.wallMid} />
          {/* Stone chimney */}
          <Rect x="29" y="25" width="5.5" height="15" fill={p.wallShade} />
          {/* Steep pitched gable roof */}
          <Polygon points="20,43 41,27 41,43" fill={p.accentLit} />
          <Polygon points="41,27 62,43 41,43" fill={p.accentDeep} />
          {/* Warm glowing millhouse windows & door */}
          <Rect x="29" y="48" width="5.5" height="5.5" fill={p.windowGlow} />
          <Rect x="47" y="48" width="5" height="5.5" fill={winFill} />
          <Path d="M36,68 L36,59 Q39.5,56 43,59 L43,68 Z" fill={p.windowDark} />
          {/* Rushing turquoise millrace & splash */}
          <Polygon points="55,68 79,68 76,61 57,61" fill={p.waterLit} />
          {/* Iconic spoked wooden waterwheel on right */}
          <Circle
            cx="65"
            cy="54"
            r="11"
            fill={p.secondaryDeep}
            stroke={p.secondaryLit}
            strokeWidth={1.6}
          />
          <Circle
            cx="65"
            cy="54"
            r="6.8"
            fill={p.waterDeep}
            stroke={p.secondaryLit}
            strokeWidth={0.9}
          />
          <Line x1="65" y1="43" x2="65" y2="65" stroke={p.secondaryLit} strokeWidth={1.1} />
          <Line x1="54" y1="54" x2="76" y2="54" stroke={p.secondaryLit} strokeWidth={1.1} />
          <Line x1="57.2" y1="46.2" x2="72.8" y2="61.8" stroke={p.secondaryLit} strokeWidth={1.0} />
          <Line x1="72.8" y1="46.2" x2="57.2" y2="61.8" stroke={p.secondaryLit} strokeWidth={1.0} />
          <Circle cx="65" cy="54" r="2.2" fill={p.secondaryLit} />
        </G>
      );

    case 'iwan':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Symmetrical flanking courtyard arcades */}
          <Rect x="21" y="47" width="14" height="21" fill={p.wallLit} />
          <Rect x="65" y="47" width="14" height="21" fill={p.wallMid} />
          <Path d="M25,68 L25,57 Q28,53 31,57 L31,68 Z" fill={p.windowDark} />
          <Path d="M69,68 L69,57 Q72,53 75,57 L75,68 Z" fill={p.windowDark} />
          {/* Twin slender tiled minarets */}
          <Rect x="25" y="23" width="5.5" height="24" fill={p.accentLit} />
          <Rect x="69.5" y="23" width="5.5" height="24" fill={p.accentDeep} />
          <Polygon points="24,23 27.75,17 31.5,23" fill={p.secondaryLit} />
          <Polygon points="68.5,23 72.25,17 76,23" fill={p.secondaryDeep} />
          {/* Grand central pishtaq portal frame */}
          <Rect x="34" y="25" width="16" height="43" fill={p.accentLit} />
          <Rect x="50" y="25" width="16" height="43" fill={p.accentBase} />
          {/* Tile frieze border */}
          <Rect x="36.5" y="27.5" width="27" height="4" fill={p.secondaryLit} />
          {/* Deep pointed muqarnas iwan archway */}
          <Path d="M39,68 L39,45 Q44,34 50,33 Q56,34 61,45 L61,68 Z" fill={p.accentDeep} />
          <Path d="M43,68 L43,49 Q46.5,41 50,40 Q53.5,41 57,49 L57,68 Z" fill={p.windowDark} />
          <Circle cx="50" cy="49" r="2.2" fill={p.windowGlow} stroke="none" />
        </G>
      );

    case 'observatory':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Raised circular stone plinth */}
          <Polygon points="24,68 76,68 72,62 28,62" fill={p.wallMid} />
          {/* Cylindrical stone observatory drum */}
          <Rect x="30" y="43" width="20" height="19" fill={p.wallLit} />
          <Rect x="50" y="43" width="20" height="19" fill={p.wallShade} />
          <Rect x="28" y="41" width="44" height="3" fill={p.secondaryBase} />
          {/* Hemispherical faceted copper/slate dome */}
          <Path d="M30,41 Q30,20 50,20 L50,41 Z" fill={p.accentLit} />
          <Path d="M50,20 Q70,20 70,41 L50,41 Z" fill={p.accentDeep} />
          {/* Split dome shutter slit */}
          <Polygon points="52,21 60,24 62,41 55,41" fill={p.windowDark} />
          {/* Extending brass telescope tube */}
          <Polygon points="54,32 75,18 77.5,21.5 56.5,35.5" fill={p.secondaryLit} />
          <Polygon points="56.5,35.5 77.5,21.5 78.5,23 57.5,37" fill={p.secondaryDeep} />
          {/* Star target along sightline */}
          <Polygon
            points="82,14 83,16.5 85.5,17.5 83,18.5 82,21 81,18.5 78.5,17.5 81,16.5"
            fill={p.windowGlow}
            stroke="none"
          />
          {/* Observatory arched door & brass portholes */}
          <Path d="M46.5,62 L46.5,53 Q50,49.5 53.5,53 L53.5,62 Z" fill={p.windowDark} />
          <Circle cx="37.5" cy="52" r="2.2" fill={p.windowGlow} />
          <Circle cx="62.5" cy="52" r="2.2" fill={winFill} />
        </G>
      );

    case 'pagoda':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stone base plinth */}
          <Polygon points="28,68 72,68 69,63 31,63" fill={p.wallMid} />
          {/* Tier 1 core & flared upturned eaves */}
          <Rect x="36" y="54" width="28" height="9" fill={p.wallLit} />
          <Rect x="50" y="54" width="14" height="9" fill={p.wallShade} />
          <Polygon points="21,54 34,51 50,48 50,55 24,56" fill={p.accentLit} />
          <Polygon points="79,54 66,51 50,48 50,55 76,56" fill={p.accentDeep} />
          {/* Tier 2 core & eaves */}
          <Rect x="39" y="44" width="22" height="7" fill={p.wallLit} />
          <Polygon points="26,44 37,41.5 50,39 50,45 29,46" fill={p.accentLit} />
          <Polygon points="74,44 63,41.5 50,39 50,45 71,46" fill={p.accentDeep} />
          {/* Tier 3 core & eaves */}
          <Rect x="42" y="35" width="16" height="6" fill={p.wallLit} />
          <Polygon points="31,35 40,32.5 50,30 50,36 33.5,36.8" fill={p.accentLit} />
          <Polygon points="69,35 60,32.5 50,30 50,36 66.5,36.8" fill={p.accentDeep} />
          {/* Tier 4 top pavilion & pointed roof */}
          <Rect x="45" y="27" width="10" height="5" fill={p.wallLit} />
          <Polygon points="36,27.5 50,21 50,28.5" fill={p.accentLit} />
          <Polygon points="64,27.5 50,21 50,28.5" fill={p.accentDeep} />
          {/* Vertical sorin finial spire */}
          <Line x1="50" y1="21" x2="50" y2="14" stroke={p.secondaryBase} strokeWidth={1.3} />
          <Circle cx="50" cy="17.5" r="1.3" fill={p.secondaryLit} />
          {/* Warm glowing doorway */}
          <Rect x="47.5" y="56.5" width="5" height="6.5" fill={p.windowGlow} />
        </G>
      );

    case 'palazzo':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Waterfront stone quay */}
          <Rect x="20" y="65" width="60" height="3.5" fill={p.waterLit} />
          {/* Symmetrical multi-story palace facade */}
          <Rect x="22" y="34" width="28" height="31" fill={p.wallLit} />
          <Rect x="50" y="34" width="28" height="31" fill={p.wallMid} />
          {/* Ornate roof cornice & central crest */}
          <Rect x="20.5" y="32" width="59" height="3.2" fill={p.accentBase} />
          <Polygon points="42,32 50,23 58,32" fill={p.secondaryLit} />
          <Polygon points="50,23 58,32 50,32" fill={p.secondaryDeep} />
          <Polygon points="21,32 23.5,27 26,32" fill={p.secondaryBase} />
          <Polygon points="74,32 76.5,27 79,32" fill={p.secondaryDeep} />
          {/* Piano-nobile 5-arch Venetian loggia */}
          <Path d="M27,50 L27,41 Q29.5,38 32,41 L32,50 Z" fill={winFill} />
          <Path d="M35.5,50 L35.5,41 Q38,38 40.5,41 L40.5,50 Z" fill={p.windowGlow} />
          <Path d="M46.5,50 L46.5,40 Q50,36.5 53.5,40 L53.5,50 Z" fill={p.windowGlow} />
          <Path d="M59.5,50 L59.5,41 Q62,38 64.5,41 L64.5,50 Z" fill={p.windowGlow} />
          <Path d="M68,50 L68,41 Q70.5,38 73,41 L73,50 Z" fill={winFill} />
          {/* Stringcourse balcony band */}
          <Rect x="22" y="50" width="56" height="2.4" fill={p.accentLit} />
          {/* Ground floor colonnade arches */}
          <Path d="M27,65 L27,57 Q30,54 33,57 L33,65 Z" fill={p.windowDark} />
          <Path d="M38,65 L38,57 Q41,54 44,57 L44,65 Z" fill={p.windowDark} />
          <Path d="M47,65 L47,56 Q50,53 53,56 L53,65 Z" fill={p.windowDark} />
          <Path d="M56,65 L56,57 Q59,54 62,57 L62,65 Z" fill={p.windowDark} />
          <Path d="M67,65 L67,57 Q70,54 73,57 L73,65 Z" fill={p.windowDark} />
        </G>
      );

    case 'mesa':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stepped adobe lower pueblo wing */}
          <Polygon points="21,68 79,68 76,51 24,51" fill={p.accentLit} />
          <Polygon points="50,68 79,68 76,51 50,51" fill={p.accentBase} />
          {/* Mid terraced adobe mass */}
          <Polygon points="29,51 71,51 67,38 33,38" fill={p.wallLit} />
          <Polygon points="50,51 71,51 67,38 50,38" fill={p.wallMid} />
          {/* Three sculpted tapering earthen towers (Sahel / Pueblo pinnacles) */}
          <Polygon points="31,42 35,25 39,42" fill={p.accentLit} />
          <Polygon points="44,41 50,19 50,41" fill={p.accentLit} />
          <Polygon points="50,19 56,41 50,41" fill={p.accentDeep} />
          <Polygon points="61,42 65,26 69,42" fill={p.accentDeep} />
          {/* Protruding horizontal timber toron beams */}
          <Line x1="45" y1="30" x2="55" y2="30" stroke={p.secondaryDeep} strokeWidth={1.1} />
          <Line x1="44" y1="34.5" x2="56" y2="34.5" stroke={p.secondaryDeep} strokeWidth={1.1} />
          <Line x1="27" y1="55" x2="36" y2="55" stroke={p.secondaryDeep} strokeWidth={1.0} />
          <Line x1="64" y1="55" x2="73" y2="55" stroke={p.secondaryDeep} strokeWidth={1.0} />
          {/* Deep recessed adobe apertures & wooden ladder */}
          <Rect x="47" y="57" width="6" height="11" fill={p.windowDark} />
          <Rect x="36" y="43" width="3.5" height="4.5" fill={winFill} />
          <Rect x="60.5" y="43" width="3.5" height="4.5" fill={winFill} />
          <Line x1="33" y1="50" x2="36" y2="68" stroke={p.secondaryBase} strokeWidth={0.9} />
          <Line x1="35.5" y1="50" x2="38.5" y2="68" stroke={p.secondaryBase} strokeWidth={0.9} />
        </G>
      );

    case 'basilica':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Slender framing corner turrets */}
          <Rect x="21" y="29" width="4.5" height="39" fill={p.wallLit} />
          <Polygon points="20.5,29 23.25,22 26,29" fill={p.accentLit} />
          <Rect x="74.5" y="29" width="4.5" height="39" fill={p.wallShade} />
          <Polygon points="74,29 76.75,22 79.5,29" fill={p.accentDeep} />
          {/* Cascading Byzantine half-domes */}
          <Path d="M25,49 Q33,34 42,49 Z" fill={p.accentLit} />
          <Path d="M58,49 Q67,34 75,49 Z" fill={p.accentDeep} />
          {/* Grand central broad golden dome & windowed drum */}
          <Rect x="36" y="37" width="28" height="9" fill={p.wallLit} />
          <Path d="M33,37 Q33,21 50,21 L50,37 Z" fill={p.secondaryLit} />
          <Path d="M50,21 Q67,21 67,37 L50,37 Z" fill={p.secondaryDeep} />
          <Polygon points="43,37 50,21.5 57,37" fill={p.secondaryBase} />
          {/* Drum clerestory lights */}
          <Rect x="40" y="39.5" width="2.2" height="3.5" fill={p.windowGlow} stroke="none" />
          <Rect x="45.5" y="39.5" width="2.2" height="3.5" fill={p.windowGlow} stroke="none" />
          <Rect x="52.3" y="39.5" width="2.2" height="3.5" fill={p.windowGlow} stroke="none" />
          <Rect x="57.8" y="39.5" width="2.2" height="3.5" fill={p.windowGlow} stroke="none" />
          {/* Lower triple-arched basilica narthex */}
          <Rect x="26" y="47" width="24" height="21" fill={p.wallLit} />
          <Rect x="50" y="47" width="24" height="21" fill={p.wallMid} />
          <Path d="M32,68 L32,57 Q35.5,53 39,57 L39,68 Z" fill={p.windowDark} />
          <Path d="M45.5,68 L45.5,55 Q50,50 54.5,55 L54.5,68 Z" fill={p.windowDark} />
          <Path d="M61,68 L61,57 Q64.5,53 68,57 L68,68 Z" fill={p.windowDark} />
        </G>
      );

    case 'citadel':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Dramatic twin-peaked Andean mountain backdrop */}
          <Polygon points="19,68 35,28 53,68" fill={p.foliageLit} />
          <Polygon points="44,68 65,19 81,68" fill={p.foliageDeep} />
          <Polygon points="54,43 65,19 72,44 63,40" fill={p.wallMid} />
          {/* Tiered polygonal Inca stone agricultural terraces */}
          <Polygon points="22,68 78,68 74,62 26,62" fill={p.wallMid} />
          <Polygon points="27,62 69,62 65,56 31,56" fill={p.wallLit} />
          <Polygon points="32,56 62,56 59,50 35,50" fill={p.wallMid} />
          {/* Trapezoidal granite temples along sunlit saddle */}
          <Polygon points="34,50 47,50 45.5,41 35.5,41" fill={p.wallLit} />
          <Polygon points="33.5,41.5 40.5,35.5 47.5,41.5" fill={p.accentLit} />
          <Polygon points="49,50 61,50 59.5,42 50.5,42" fill={p.wallShade} />
          <Polygon points="48.5,42.5 55,37 61.5,42.5" fill={p.accentDeep} />
          {/* Intihuatana summit stone & trapezoidal doorway */}
          <Polygon points="45,35 48,35 47.5,30 45.5,30" fill={p.secondaryLit} />
          <Polygon points="38.5,50 42.5,50 42,44.5 39,44.5" fill={p.windowDark} />
        </G>
      );

    case 'keep':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stout square stone fortress keep */}
          <Rect x="30" y="31" width="20" height="37" fill={p.wallLit} />
          <Rect x="50" y="31" width="20" height="37" fill={p.wallShade} />
          {/* Protruding corner bartizan watch-turrets */}
          <Polygon points="26,39 34,39 34,26 26,26" fill={p.wallLit} />
          <Polygon points="26,39 34,39 30,44" fill={p.wallMid} />
          <Polygon points="24.5,26 30,19 35.5,26" fill={p.accentLit} />
          <Polygon points="66,39 74,39 74,26 66,26" fill={p.wallShade} />
          <Polygon points="66,39 74,39 70,44" fill={p.wallShade} />
          <Polygon points="64.5,26 70,19 75.5,26" fill={p.accentDeep} />
          {/* Crenellated battlements between turrets */}
          <Rect x="37" y="27.5" width="4.5" height="3.5" fill={p.wallLit} />
          <Rect x="45" y="27.5" width="5" height="3.5" fill={p.wallLit} />
          <Rect x="50" y="27.5" width="5" height="3.5" fill={p.wallMid} />
          <Rect x="58.5" y="27.5" width="4.5" height="3.5" fill={p.wallShade} />
          {/* Summit banner pennant */}
          <Line x1="50" y1="27.5" x2="50" y2="17" stroke={p.secondaryDeep} strokeWidth={1.1} />
          <Polygon points="50,17.5 60,20 50,23" fill={p.accentBase} />
          {/* Arrow-slit windows & portcullis gatehouse */}
          <Rect x="38.5" y="39" width="2.4" height="6.5" fill={winFill} />
          <Rect x="59" y="39" width="2.4" height="6.5" fill={winFill} />
          <Path d="M44,68 L44,56 Q50,50 56,56 L56,68 Z" fill={p.windowDark} />
          <Line x1="47.5" y1="53" x2="47.5" y2="68" stroke={p.wallMid} strokeWidth={0.7} />
          <Line x1="52.5" y1="53" x2="52.5" y2="68" stroke={p.wallMid} strokeWidth={0.7} />
          <Line x1="44" y1="60" x2="56" y2="60" stroke={p.wallMid} strokeWidth={0.7} />
        </G>
      );

    case 'aqueduct':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Continuous water channel at summit */}
          <Rect x="19" y="29" width="62" height="3.2" fill={p.waterLit} />
          {/* Upper tier cornice & 5 rhythmic smaller arches */}
          <Rect x="19" y="32" width="62" height="14" fill={p.wallLit} />
          <Rect x="50" y="32" width="31" height="14" fill={p.wallMid} />
          <Path d="M22.5,46 L22.5,38 Q26,34.5 29.5,38 L29.5,46 Z" fill={p.skyMid} />
          <Path d="M34.5,46 L34.5,38 Q38,34.5 41.5,38 L41.5,46 Z" fill={p.skyMid} />
          <Path d="M46.5,46 L46.5,38 Q50,34.5 53.5,38 L53.5,46 Z" fill={p.skyMid} />
          <Path d="M58.5,46 L58.5,38 Q62,34.5 65.5,38 L65.5,46 Z" fill={p.skyMid} />
          <Path d="M70.5,46 L70.5,38 Q74,34.5 77.5,38 L77.5,46 Z" fill={p.skyMid} />
          {/* Mid cornice stringcourse */}
          <Rect x="18" y="45.5" width="64" height="3.2" fill={p.accentBase} />
          {/* Lower tier with 3 monumental tall canyon arches */}
          <Rect x="19" y="48.5" width="31" height="19.5" fill={p.wallLit} />
          <Rect x="50" y="48.5" width="31" height="19.5" fill={p.wallShade} />
          <Path d="M24,68 L24,56 Q31,49.5 38,56 L38,68 Z" fill={p.skyBottom} />
          <Path d="M43,68 L43,56 Q50,49.5 57,56 L57,68 Z" fill={p.skyBottom} />
          <Path d="M62,68 L62,56 Q69,49.5 76,56 L76,68 Z" fill={p.skyBottom} />
        </G>
      );

    case 'amphitheater':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Inner curved arena cavity visible through broken upper crown */}
          <Polygon points="24,42 50,35 76,42 74,66 26,66" fill={p.wallShade} />
          {/* Iconic stepped Colosseum outer travertine shell (higher on left) */}
          <Path
            d="M21,67 L21,31 Q35,25 53,27 L55,34 L63,35 L65,41 L79,43 L79,67 Q50,71 21,67 Z"
            fill={p.wallLit}
          />
          <Path d="M52,27 L55,34 L63,35 L65,41 L79,43 L79,67 Q66,69.5 52,69.5 Z" fill={p.wallMid} />
          {/* Horizontal travertine cornice bands */}
          <Path d="M21,44 Q50,47 79,44" fill="none" stroke={p.accentBase} strokeWidth={1.1} />
          <Path d="M21,55 Q50,58 79,55" fill="none" stroke={p.accentBase} strokeWidth={1.1} />
          {/* Rhythmic tiers of shadowed amphitheater arches */}
          <Path d="M26,43 L26,36 Q28.5,33.5 31,36 L31,43 Z" fill={p.windowDark} />
          <Path d="M35,43.5 L35,36.5 Q37.5,34 40,36.5 L40,43.5 Z" fill={p.windowDark} />
          <Path d="M44,44 L44,37 Q46.5,34.5 49,37 L49,44 Z" fill={p.windowDark} />

          <Path d="M26,54 L26,48 Q28.5,45.5 31,48 L31,54 Z" fill={p.windowDark} />
          <Path d="M35,54.8 L35,48.8 Q37.5,46.3 40,48.8 L40,54.8 Z" fill={p.windowDark} />
          <Path d="M44,55.2 L44,49.2 Q46.5,46.7 49,49.2 L49,55.2 Z" fill={p.windowDark} />
          <Path d="M53,55.2 L53,49.2 Q55.5,46.7 58,49.2 L58,55.2 Z" fill={p.windowDark} />
          <Path d="M62,54.6 L62,48.6 Q64.5,46.1 67,48.6 L67,54.6 Z" fill={p.windowDark} />
          <Path d="M70,54 L70,48 Q72.5,45.5 75,48 L75,54 Z" fill={p.windowDark} />

          <Path d="M27,66.5 L27,60 Q29.5,57.5 32,60 L32,66.5 Z" fill={p.windowDark} />
          <Path d="M37,67.2 L37,60.7 Q39.5,58.2 42,60.7 L42,67.2 Z" fill={p.windowDark} />
          <Path d="M47,67.5 L47,60.5 Q50,57.5 53,60.5 L53,67.5 Z" fill={p.windowGlow} />
          <Path d="M58,67.2 L58,60.7 Q60.5,58.2 63,60.7 L63,67.2 Z" fill={p.windowDark} />
          <Path d="M68,66.5 L68,60 Q70.5,57.5 73,60 L73,66.5 Z" fill={p.windowDark} />
        </G>
      );

    case 'chalet':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Flanking mini alpine evergreens */}
          <Polygon points="20,68 25,53 30,68" fill={p.foliageLit} />
          <Polygon points="70,68 75,52 80,68" fill={p.foliageDeep} />
          {/* Stone chimney */}
          <Rect x="60" y="25" width="5.5" height="14" fill={p.wallShade} />
          {/* Timber chalet walls */}
          <Rect x="29" y="43" width="21" height="25" fill={p.wallLit} />
          <Rect x="50" y="43" width="21" height="25" fill={p.wallMid} />
          {/* Broad overhanging snow-frosted Alpine A-frame gable */}
          <Polygon points="19,46 50,23 50,45" fill={p.accentLit} />
          <Polygon points="50,23 81,46 50,45" fill={p.accentDeep} />
          {/* Crisp snow ridge highlight along eaves */}
          <Polygon points="19,46 50,22 81,46 77,46 50,26 23,46" fill={p.wallLit} />
          {/* Carved timber upper balcony railing */}
          <Rect x="32" y="48" width="36" height="4.5" fill={p.secondaryBase} />
          <Line x1="36" y1="48" x2="36" y2="52.5" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Line x1="43" y1="48" x2="43" y2="52.5" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Line x1="50" y1="48" x2="50" y2="52.5" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Line x1="57" y1="48" x2="57" y2="52.5" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Line x1="64" y1="48" x2="64" y2="52.5" stroke={p.secondaryDeep} strokeWidth={0.8} />
          {/* Warm glowing hearth & attic windows */}
          <Polygon points="46,42 50,35 54,42" fill={p.windowGlow} />
          <Rect x="35" y="56.5" width="6" height="6" fill={p.windowGlow} />
          <Rect x="59" y="56.5" width="6" height="6" fill={p.windowGlow} />
          <Rect x="46.5" y="57" width="7" height="11" fill={p.windowDark} />
        </G>
      );

    case 'arch':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Twin sculpted ceremonial gate piers */}
          <Rect x="25" y="35" width="13" height="33" fill={p.accentLit} />
          <Rect x="62" y="35" width="13" height="33" fill={p.accentDeep} />
          {/* Pier base plinths */}
          <Rect x="23" y="63" width="17" height="5" fill={p.wallLit} />
          <Rect x="60" y="63" width="17" height="5" fill={p.wallMid} />
          {/* Grand lintel & ceremonial curved/stepped roof crown */}
          <Rect x="22" y="31" width="56" height="5.5" fill={p.secondaryLit} />
          <Polygon points="19,31 32,24 50,21 50,31" fill={p.accentLit} />
          <Polygon points="50,21 68,24 81,31 50,31" fill={p.accentDeep} />
          <Polygon points="42,24 50,17 58,24" fill={p.secondaryBase} />
          {/* Sweeping central arch portal framing sunlit sky */}
          <Path d="M36,36 L64,36 L64,51 Q64,39 50,39 Q36,39 36,51 Z" fill={p.accentBase} />
          {/* Festive hanging lanterns under portal */}
          <Line x1="43" y1="39.5" x2="43" y2="45" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Circle cx="43" cy="46.5" r="2.1" fill={p.windowGlow} />
          <Line x1="57" y1="39.5" x2="57" y2="45" stroke={p.secondaryDeep} strokeWidth={0.8} />
          <Circle cx="57" cy="46.5" r="2.1" fill={p.windowGlow} />
          {/* Pier ornamental reliefs */}
          <Rect x="29" y="44" width="5" height="12" fill={p.secondaryLit} />
          <Rect x="66" y="44" width="5" height="12" fill={p.secondaryBase} />
        </G>
      );

    case 'stupa':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Stepped sacred mandala terrace plinth */}
          <Polygon points="21,68 79,68 75,61 25,61" fill={p.wallMid} />
          <Polygon points="26,61 74,61 70,55 30,55" fill={p.wallLit} />
          {/* Serene hemispherical anda dome */}
          <Path d="M30,55 Q30,32 50,32 L50,55 Z" fill={p.wallLit} />
          <Path d="M50,32 Q70,32 70,55 L50,55 Z" fill={p.wallShade} />
          {/* Gilded decorative lotus band */}
          <Rect x="30" y="51.5" width="40" height="3.5" fill={p.accentBase} />
          {/* Square harmika crown box */}
          <Rect x="44" y="27.5" width="6" height="5.5" fill={p.accentLit} />
          <Rect x="50" y="27.5" width="6" height="5.5" fill={p.accentDeep} />
          {/* Tapered ringed conical finial spire */}
          <Polygon points="45.5,27.5 50,15 50,27.5" fill={p.secondaryLit} />
          <Polygon points="50,15 54.5,27.5 50,27.5" fill={p.secondaryDeep} />
          <Line x1="46.5" y1="24" x2="53.5" y2="24" stroke={p.accentDeep} strokeWidth={0.7} />
          <Line x1="47.5" y1="21" x2="52.5" y2="21" stroke={p.accentDeep} strokeWidth={0.7} />
          {/* Central shrine niche with warm candlelight */}
          <Path d="M46,61 L46,51 Q50,47 54,51 L54,61 Z" fill={p.windowDark} />
          <Circle cx="50" cy="54.5" r="2" fill={p.windowGlow} stroke="none" />
        </G>
      );

    case 'manor':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Tall pointed corner Gothic witch-hat turret on left */}
          <Rect x="25" y="34" width="11" height="34" fill={p.wallMid} />
          <Polygon points="22.5,34.5 30.5,16 30.5,34.5" fill={p.accentLit} />
          <Polygon points="30.5,16 38.5,34.5 30.5,34.5" fill={p.accentDeep} />
          {/* Main hillside manor body */}
          <Rect x="36" y="39" width="21" height="29" fill={p.wallLit} />
          <Rect x="57" y="39" width="18" height="29" fill={p.wallShade} />
          {/* Steep mansard / Gothic gable roofline */}
          <Polygon points="34,40 48,25 60,40" fill={p.accentLit} />
          <Polygon points="54,40 66,27 78,40" fill={p.accentDeep} />
          {/* Ornamental wrought-iron crest & gable window */}
          <Line x1="48" y1="25" x2="48" y2="20" stroke={p.secondaryBase} strokeWidth={1.0} />
          <Line x1="66" y1="27" x2="66" y2="22.5" stroke={p.secondaryBase} strokeWidth={1.0} />
          {/* Glowing lantern-lit arched Gothic windows */}
          <Path d="M28.5,48 L28.5,41 Q30.5,38.5 32.5,41 L32.5,48 Z" fill={p.windowGlow} />
          <Path d="M42,50 L42,43 Q45,40 48,43 L48,50 Z" fill={p.windowGlow} />
          <Path d="M62,50 L62,43 Q65,40 68,43 L68,50 Z" fill={p.windowGlow} />
          <Rect x="42" y="56" width="5.5" height="6.5" fill={winFill} />
          <Rect x="62" y="56" width="5.5" height="6.5" fill={p.windowGlow} />
          {/* Recessed pointed manor entry */}
          <Path d="M51,68 L51,57 Q54.5,53 58,57 L58,68 Z" fill={p.windowDark} />
        </G>
      );

    case 'barn':
      return (
        <G stroke={s} strokeOpacity={so} strokeWidth={sw} strokeLinejoin="round">
          {/* Cylindrical domed grain silo on right */}
          <Rect x="65" y="33" width="13" height="35" fill={p.wallMid} />
          <Rect x="65" y="33" width="6.5" height="35" fill={p.wallLit} />
          <Path d="M64.5,33 Q64.5,24 71.5,24 Q78.5,24 78.5,33 Z" fill={p.secondaryBase} />
          <Path d="M71.5,24 Q78.5,24 78.5,33 L71.5,33 Z" fill={p.secondaryDeep} />
          {/* Classic double-sloped gambrel timber barn */}
          <Polygon points="24,68 24,45 31,34 45,27 59,34 66,45 66,68" fill={p.accentBase} />
          <Polygon points="24,68 24,45 31,34 45,27 45,68" fill={p.accentLit} />
          {/* Gambrel roof eaves trim */}
          <Path
            d="M21.5,46 L30.5,33 L45,25.5 L59.5,33 L68.5,46"
            fill="none"
            stroke={p.wallLit}
            strokeWidth={2.2}
          />
          {/* Louvered summit cupola */}
          <Rect x="41.5" y="21.5" width="7" height="5" fill={p.wallLit} />
          <Polygon points="40,22 45,17.5 50,22" fill={p.secondaryBase} />
          {/* Crisp X-braced hayloft & double barn doors */}
          <Rect x="41.5" y="37" width="7" height="7" fill={p.windowGlow} />
          <Rect
            x="36"
            y="51"
            width="18"
            height="17"
            fill={p.accentDeep}
            stroke={p.wallLit}
            strokeWidth={1.1}
          />
          <Line x1="36" y1="51" x2="54" y2="68" stroke={p.wallLit} strokeWidth={1.1} />
          <Line x1="54" y1="51" x2="36" y2="68" stroke={p.wallLit} strokeWidth={1.1} />
          <Line x1="45" y1="51" x2="45" y2="68" stroke={p.wallLit} strokeWidth={1.0} />
        </G>
      );

    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

/**
 * Museum-grade low-poly vector architectural emblem medallion.
 * Used across the Passport Collection Gallery (all 53 monuments),
 * Almanac preview cards, and the native non-WebGL diorama fallback.
 */
export function MonumentMedallion({
  monument,
  size = 76,
  locked = false,
  festivalYearBadge,
  structuralStage,
  embellishmentTier,
}: MonumentMedallionProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const clipId = `med-clip-${uid}`;
  const skyGradId = `med-sky-${uid}`;
  const auraGradId = `med-aura-${uid}`;
  const revealClipId = `med-rev-${uid}`;

  const tier = clamp(Math.round(embellishmentTier ?? 0), 0, 4);
  const hasProgressMode = !locked && structuralStage !== undefined;
  const clampedStage = hasProgressMode ? clamp(Math.round(structuralStage), 0, 16) : 16;
  const stageRatio = hasProgressMode ? clampedStage / 16 : null;

  const palette = locked
    ? createBlueprintPalette()
    : createUnlockedPalette(monument, stageRatio, tier);
  const blueprintGhostPalette = createBlueprintPalette();

  const showLandscapeFlourish = !locked && tier >= 1;
  const showLightFlourish = !locked && (tier >= 2 || (stageRatio !== null && stageRatio >= 0.75));
  const showMotionFlourish = !locked && tier >= 3;
  const showRadianceSparkles = !locked && tier >= 4;

  // Construction elevation line for native progress mode (y=70 at stage 0 -> y=12 at stage 16)
  const revealY = stageRatio !== null ? 70 - stageRatio * 58 : 0;
  const isPartialBuild = hasProgressMode && clampedStage < 16;

  // Progress arc geometry along inner ring when structuralStage is provided
  const progressRadius = 46.5;
  const progressCircumference = 2 * Math.PI * progressRadius;
  const progressDashOffset =
    stageRatio !== null ? progressCircumference * (1 - stageRatio) : progressCircumference;

  const badgeLabel =
    festivalYearBadge !== undefined && festivalYearBadge !== null
      ? String(festivalYearBadge).trim()
      : '';
  const badgeFontSize = clamp(Math.round(size * 0.125), 8, 12);

  return (
    <View
      style={{
        width: size,
        height: size,
        position: 'relative',
      }}
      accessibilityRole="image"
      accessibilityLabel={locked ? `${monument.name} blueprint (locked)` : monument.name}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={clipId}>
            <Rect x="2" y="2" width="96" height="96" rx="22" ry="22" />
          </ClipPath>

          <LinearGradient id={skyGradId} x1="0.1" y1="0" x2="0.85" y2="1">
            <Stop offset="0%" stopColor={palette.skyTop} />
            <Stop offset="56%" stopColor={palette.skyMid} />
            <Stop offset="100%" stopColor={palette.skyBottom} />
          </LinearGradient>

          <LinearGradient id={auraGradId} x1="0.5" y1="0" x2="0.5" y2="1">
            <Stop
              offset="0%"
              stopColor={tier >= 4 ? '#FFE499' : palette.secondaryLit}
              stopOpacity={tier >= 4 ? 0.55 : 0.36}
            />
            <Stop offset="100%" stopColor={palette.skyMid} stopOpacity={0} />
          </LinearGradient>

          {isPartialBuild ? (
            <ClipPath id={revealClipId}>
              <Rect x="0" y={revealY} width="100" height={100 - revealY} />
            </ClipPath>
          ) : null}
        </Defs>

        {/* Cameo clipped architectural postcard */}
        <G clipPath={`url(#${clipId})`}>
          {/* Sky gouache / blueprint paper wash */}
          <Rect x="2" y="2" width="96" height="96" fill={`url(#${skyGradId})`} />

          {/* Subtle geometric sky facets */}
          <Polygon
            points="58,2 98,2 98,38 72,21"
            fill={palette.skyFacet}
            opacity={locked ? 0.36 : 0.34}
          />
          <Polygon
            points="2,2 40,2 20,24 2,16"
            fill={palette.sunHalo}
            opacity={locked ? 0.3 : 0.32}
          />

          {locked ? (
            /* Architectural blueprint drafting grid & compass rings (no padlocks) */
            <G opacity={0.62}>
              {[16, 30, 44, 58, 72, 86].map((coord) => (
                <G key={coord}>
                  <Line x1="2" y1={coord} x2="98" y2={coord} stroke="#A6BAD0" strokeWidth={0.45} />
                  <Line x1={coord} y1="2" x2={coord} y2="98" stroke="#A6BAD0" strokeWidth={0.45} />
                </G>
              ))}
              <Circle
                cx="50"
                cy="49"
                r="31"
                fill="none"
                stroke="#8EA6C0"
                strokeWidth={0.65}
                strokeDasharray="2.2 2.8"
              />
              {/* Blueprint drafting registration crosshairs */}
              <Line x1="11" y1="14" x2="17" y2="14" stroke="#7A94B2" strokeWidth={0.75} />
              <Line x1="14" y1="11" x2="14" y2="17" stroke="#7A94B2" strokeWidth={0.75} />
              <Line x1="83" y1="86" x2="89" y2="86" stroke="#7A94B2" strokeWidth={0.75} />
              <Line x1="86" y1="83" x2="86" y2="89" stroke="#7A94B2" strokeWidth={0.75} />
            </G>
          ) : (
            /* Unlocked sunlit atmosphere: sun disc, faceted progress aura, sun-rays, horizon hills */
            <G>
              {/* Soft top-left sun disc */}
              <Circle cx="23" cy="22" r="10.5" fill={palette.sunHalo} opacity={0.48} />
              <Circle cx="23" cy="22" r="5.6" fill={palette.sunCore} opacity={0.9} />

              {/* Faceted geometric progress / completion aura behind monument */}
              {hasProgressMode || tier >= 2 ? (
                <Polygon
                  points="50,12 77,35 70,66 30,66 23,35"
                  fill={`url(#${auraGradId})`}
                  opacity={
                    hasProgressMode ? 0.25 + (stageRatio ?? 0) * 0.65 : tier >= 4 ? 0.78 : 0.42
                  }
                />
              ) : null}

              {/* Tier 2+ sunlit diagonal sunbeams */}
              {showLightFlourish ? (
                <G opacity={0.28}>
                  <Polygon points="14,6 32,6 64,68 46,68" fill="#FFF7D6" />
                  <Polygon points="38,6 49,6 82,68 70,68" fill="#FFF7D6" />
                </G>
              ) : null}

              {/* Distant matte low-poly mountain horizon */}
              <Polygon
                points="2,72 19,54 38,65 56,51 77,63 98,53 98,98 2,98"
                fill={palette.hillFar}
                opacity={0.55}
              />
              <Polygon
                points="2,78 27,63 50,74 74,62 98,74 98,98 2,98"
                fill={palette.hillNear}
                opacity={0.45}
              />
            </G>
          )}

          {/* Subtle blueprint drafting lines during partial native progress build */}
          {isPartialBuild ? (
            <G opacity={0.34}>
              <Circle
                cx="50"
                cy="49"
                r="31"
                fill="none"
                stroke={palette.accentBase}
                strokeWidth={0.6}
                strokeDasharray="2 3"
              />
              <Line x1="20" y1="40" x2="80" y2="40" stroke={palette.accentBase} strokeWidth={0.4} />
              <Line x1="50" y1="14" x2="50" y2="68" stroke={palette.accentBase} strokeWidth={0.4} />
            </G>
          ) : null}

          {/* Floating miniature sculpted rock island pedestal */}
          <G>
            {/* Subtle soft ambient shadow below floating keel */}
            <Polygon
              points="37,92 50,89.5 63,92 50,94.5"
              fill={palette.islandCliffDeep}
              opacity={0.2}
            />
            {/* Left sunlit sandstone cliff facet */}
            <Polygon points="17,70 35,74 50,89 27,82" fill={palette.islandCliffLit} />
            {/* Center faceted stone keel */}
            <Polygon points="35,74 65,74 50,89" fill={palette.islandCliffMid} />
            {/* Right shaded rock cliff facet */}
            <Polygon points="65,74 83,70 73,82 50,89" fill={palette.islandCliffDeep} />
            {/* Meadow / limestone top terrace */}
            <Polygon points="16,70 50,64.5 84,70 65,74.5 35,74.5" fill={palette.islandTopLit} />
            <Polygon points="50,64.5 84,70 65,74.5 50,74.5" fill={palette.islandTopShade} />
            {/* Tiny floating island pebble crumbs */}
            <Polygon points="21,84 25,82.5 24,86.5" fill={palette.islandCliffMid} />
            <Polygon points="76,82.5 80,81 79,85" fill={palette.islandCliffDeep} />
          </G>

          {/* Tier 1+ Landscape flourish: twin low-poly flanking cypress silhouettes */}
          {showLandscapeFlourish ? (
            <G>
              <Polygon points="18,69 21,57 24,69" fill={palette.foliageLit} />
              <Polygon points="21,57 24,69 21,69" fill={palette.foliageDeep} />
              <Polygon points="76,69 79,56 82,69" fill={palette.foliageLit} />
              <Polygon points="79,56 82,69 79,69" fill={palette.foliageDeep} />
            </G>
          ) : null}

          {/* Architectural Monument Silhouette */}
          {isPartialBuild ? (
            <G>
              {/* Undiscovered upper blueprint preview */}
              <G opacity={0.42}>
                <MonumentArchitecture
                  kind={monument.silhouetteKind}
                  p={blueprintGhostPalette}
                  glowBoost={false}
                />
              </G>
              {/* Sunlit built elevation rising from stage 0..16 */}
              <G clipPath={`url(#${revealClipId})`}>
                <MonumentArchitecture
                  kind={monument.silhouetteKind}
                  p={palette}
                  glowBoost={showLightFlourish}
                />
              </G>
              {/* Crisp golden elevation level line */}
              {clampedStage > 0 ? (
                <Line
                  x1="16"
                  y1={revealY}
                  x2="84"
                  y2={revealY}
                  stroke="#F7C95C"
                  strokeWidth={0.95}
                  strokeDasharray="2.5 2"
                  opacity={0.9}
                />
              ) : null}
            </G>
          ) : (
            <MonumentArchitecture
              kind={monument.silhouetteKind}
              p={palette}
              glowBoost={showLightFlourish}
            />
          )}

          {/* Tier 3+ Motion flourish: warm floating sky-lantern motes */}
          {showMotionFlourish ? (
            <G>
              <Circle cx="24" cy="36" r="1.4" fill="#FFE69E" opacity={0.92} />
              <Circle cx="76" cy="31" r="1.6" fill="#FFE69E" opacity={0.95} />
              <Circle cx="67" cy="21" r="1.1" fill="#FFF3C4" opacity={0.85} />
              <Circle cx="33" cy="24" r="1.0" fill="#FFF3C4" opacity={0.8} />
            </G>
          ) : null}

          {/* Tier 4 Radiance flourish: crisp 4-point golden architectural diamond sparkles */}
          {showRadianceSparkles ? (
            <G>
              <Polygon
                points="29,19 30.2,22 33.2,23.2 30.2,24.4 29,27.4 27.8,24.4 24.8,23.2 27.8,22"
                fill="#FFE285"
              />
              <Polygon
                points="74,17 75.3,20.5 78.8,21.8 75.3,23.1 74,26.6 72.7,23.1 69.2,21.8 72.7,20.5"
                fill="#FFF1B8"
              />
              <Polygon
                points="50,7.5 51,10.2 53.7,11.2 51,12.2 50,14.9 49,12.2 46.3,11.2 49,10.2"
                fill="#FFD86B"
              />
              <Circle cx="81" cy="37" r="1.15" fill="#FFE8A3" />
              <Circle cx="18" cy="43" r="1.1" fill="#FFE8A3" />
            </G>
          ) : null}

          {/* Inner museum cameo architectural bezel */}
          <Rect
            x="4.5"
            y="4.5"
            width="91"
            height="91"
            rx="19.5"
            ry="19.5"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={locked ? 0.52 : 0.45}
            strokeWidth={1.1}
          />
        </G>

        {/* Outer sculpted cameo rim */}
        <Rect
          x="2"
          y="2"
          width="96"
          height="96"
          rx="22"
          ry="22"
          fill="none"
          stroke={palette.frameOuter}
          strokeWidth={1.8}
        />
        <Rect
          x="3.4"
          y="3.4"
          width="93.2"
          height="93.2"
          rx="20.6"
          ry="20.6"
          fill="none"
          stroke={palette.frameStroke}
          strokeOpacity={0.75}
          strokeWidth={0.85}
        />

        {/* Optional native progress mode rim indicator */}
        {hasProgressMode ? (
          <G transform="rotate(-90 50 50)">
            <Circle
              cx="50"
              cy="50"
              r={progressRadius}
              fill="none"
              stroke={monument.accentHex}
              strokeOpacity={0.18}
              strokeWidth={2.2}
            />
            <Circle
              cx="50"
              cy="50"
              r={progressRadius}
              fill="none"
              stroke={tier >= 4 ? '#E8A825' : monument.accentHex}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeDasharray={`${progressCircumference} ${progressCircumference}`}
              strokeDashoffset={progressDashOffset}
            />
          </G>
        ) : null}
      </Svg>

      {/* Optional Festival Year Stamp Badge */}
      {badgeLabel.length > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: Math.max(3, Math.round(size * 0.05)),
            right: Math.max(3, Math.round(size * 0.05)),
            paddingHorizontal: Math.max(4, Math.round(size * 0.065)),
            paddingVertical: Math.max(1.5, Math.round(size * 0.022)),
            borderRadius: 999,
            backgroundColor: locked ? 'rgba(84, 106, 130, 0.92)' : 'rgba(28, 23, 21, 0.88)',
            borderWidth: 1,
            borderColor: locked ? 'rgba(220, 232, 245, 0.7)' : 'rgba(244, 202, 110, 0.78)',
          }}
        >
          <Text
            style={{
              fontFamily: MONO_FONT,
              fontSize: badgeFontSize,
              lineHeight: badgeFontSize + 2,
              fontWeight: '800',
              color: locked ? '#EDF4FB' : '#FCE09B',
              letterSpacing: 0.4,
            }}
          >
            {badgeLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
