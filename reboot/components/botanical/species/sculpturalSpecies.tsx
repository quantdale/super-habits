import React from 'react';
import { G, Polygon } from 'react-native-svg';
import type { CultivarPalette, CultivarTier } from '@/reboot/progression/botanicalCatalog';

export const SCULPTURAL_SPECIES_IDS = ['cactus', 'agave', 'jade', 'baobab'] as const;

export type SculpturalSpeciesId = (typeof SCULPTURAL_SPECIES_IDS)[number];

export type SculpturalRenderProps = {
  step: number; // 0..20
  palette: CultivarPalette;
  cultivarTier: CultivarTier;
  isThumb: boolean;
  isHero: boolean;
};

type CultivarAccents = {
  haloPrimary: string;
  haloSecondary: string;
  moteBright: string;
  moteWarm: string;
  sunRim: string;
  spineLight: string;
  spineShadow: string;
  pollenCore: string;
  ivoryBloom: string;
  ivoryShadow: string;
  barkSunTint: string;
  barkWarmTint: string;
  barkShadowTint: string;
};

const CULTIVAR_ACCENTS: Record<CultivarTier, CultivarAccents> = {
  classic: {
    haloPrimary: '#FFE499',
    haloSecondary: '#FFF4CC',
    moteBright: '#FFF7D6',
    moteWarm: '#FBD277',
    sunRim: '#FFF4CF',
    spineLight: '#F4E3B0',
    spineShadow: '#C7AE71',
    pollenCore: '#FFE066',
    ivoryBloom: '#FFF8EE',
    ivoryShadow: '#EADAC2',
    barkSunTint: '#E0A678',
    barkWarmTint: '#B97349',
    barkShadowTint: '#4A2F1F',
  },
  golden: {
    haloPrimary: '#FFD859',
    haloSecondary: '#FFF1AE',
    moteBright: '#FFF8CE',
    moteWarm: '#F5BA38',
    sunRim: '#FFF5BE',
    spineLight: '#FCE8A6',
    spineShadow: '#C99B3B',
    pollenCore: '#FFF08A',
    ivoryBloom: '#FFF9DF',
    ivoryShadow: '#EDD39A',
    barkSunTint: '#EBC070',
    barkWarmTint: '#C88D3E',
    barkShadowTint: '#5A3E18',
  },
  moonlit: {
    haloPrimary: '#A5CDFF',
    haloSecondary: '#E3F0FF',
    moteBright: '#F2F8FF',
    moteWarm: '#9EC2FA',
    sunRim: '#EBF4FF',
    spineLight: '#DCEBFF',
    spineShadow: '#8AA7D1',
    pollenCore: '#E6F2FF',
    ivoryBloom: '#F2F7FF',
    ivoryShadow: '#BDD3F2',
    barkSunTint: '#B8CBE8',
    barkWarmTint: '#7C93B8',
    barkShadowTint: '#253554',
  },
  royal: {
    haloPrimary: '#D49BFF',
    haloSecondary: '#F8E3A6',
    moteBright: '#FFF1BE',
    moteWarm: '#DFB0FF',
    sunRim: '#F9E8FF',
    spineLight: '#F6E0A8',
    spineShadow: '#A678D6',
    pollenCore: '#FFE88F',
    ivoryBloom: '#FBF2FF',
    ivoryShadow: '#D7B9EB',
    barkSunTint: '#CCA0D9',
    barkWarmTint: '#8C5E9E',
    barkShadowTint: '#31194A',
  },
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [128, 128, 128];
}

function blendHex(baseHex: string, targetHex: string, weight: number): string {
  const t = Math.max(0, Math.min(1, weight));
  const [br, bg, bb] = parseHex(baseHex);
  const [tr, tg, tb] = parseHex(targetHex);
  const toHex = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(br + (tr - br) * t)}${toHex(bg + (tg - bg) * t)}${toHex(bb + (tb - bb) * t)}`;
}

function diamondPoints(cx: number, cy: number, rx: number, ry: number): string {
  return `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
}

function star4Points(cx: number, cy: number, outer: number, inner: number): string {
  return [
    `${cx},${cy - outer}`,
    `${cx + inner},${cy - inner}`,
    `${cx + outer},${cy}`,
    `${cx + inner},${cy + inner}`,
    `${cx},${cy + outer}`,
    `${cx - inner},${cy + inner}`,
    `${cx - outer},${cy}`,
    `${cx - inner},${cy - inner}`,
  ].join(' ');
}

function hexCoinPoints(cx: number, cy: number, rx: number, ry: number, tilt = 0): string {
  const pts: [number, number][] = [
    [cx - rx * 0.52, cy - ry],
    [cx + rx * 0.52, cy - ry],
    [cx + rx, cy],
    [cx + rx * 0.52, cy + ry],
    [cx - rx * 0.52, cy + ry],
    [cx - rx, cy],
  ];
  if (tilt === 0) {
    return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  }
  const rad = (tilt * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return pts
    .map(([x, y]) => {
      const dx = x - cx;
      const dy = y - cy;
      return `${(cx + dx * cos - dy * sin).toFixed(1)},${(cy + dx * sin + dy * cos).toFixed(1)}`;
    })
    .join(' ');
}

// ============================================================================
// 1. CACTUS — Desert Saguaro (Carnegiea gigantea)
// Tall 3-facet fluted ribbed monolith with pale-gold spine-ridge notches,
// asymmetric lower-left & higher-right bent U-arms, and vermilion-coral blooms.
// ============================================================================
function renderCactus({
  step,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: SculpturalRenderProps): React.ReactNode {
  const s = Math.max(0, Math.min(20, Math.floor(step)));
  if (s <= 0) return null;

  const acc = CULTIVAR_ACCENTS[cultivarTier];
  const ribLight = palette.leafLight;
  const ribMid = palette.leafPrimary;
  const ribDark = palette.leafShadow;
  const ribGroove = palette.stemColor;
  const ribRim = blendHex(palette.leafLight, acc.sunRim, 0.42);
  const bloomMid = palette.bloomColor;
  const bloomHi = palette.bloomLight;
  const haloOpacity = isHero ? 0.25 : 0.18;

  // Dynamic column height climbing smoothly across early/mid stages
  const topY = s >= 11 ? 23 : s >= 7 ? 35 : s >= 5 ? 45 : s >= 4 ? 55 : s >= 2 ? 65 : 74;

  return (
    <G>
      {/* Stage 20 Back Botanical Radiance Halo (hidden on thumbs) */}
      {s >= 20 && !isThumb ? (
        <Polygon
          points="60,8 96,26 102,52 60,72 18,52 24,26"
          fill={acc.haloPrimary}
          fillOpacity={haloOpacity}
        />
      ) : null}

      {/* Stage 1: Compact faceted desert cactus button breaking soil */}
      {s === 1 ? (
        <G>
          <Polygon points="53,84 53,75 60,72 60,84" fill={ribLight} />
          <Polygon points="60,72 67,75 67,84 60,84" fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 6..7: Lower-left arm bud emerging before elbow extends */}
      {s >= 6 && s < 8 ? (
        <G>
          <Polygon points="52,58 43,59 42,63 52,63" fill={ribLight} />
          <Polygon points="52,63 42,63 44,67 52,66" fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 8+: Lower-left bent U-arm horizontal elbow */}
      {s >= 8 ? (
        <G>
          <Polygon points="52,56 36,56 30,52 30,61 52,61" fill={ribLight} />
          <Polygon points="52,61 30,61 35,66 52,66" fill={ribDark} />
          <Polygon points="30,52 35,56 35,66 30,61" fill={ribMid} />
        </G>
      ) : null}

      {/* Stage 10+: Lower-left arm vertical shaft rising upward */}
      {s >= 10 ? (
        <G>
          <Polygon
            points={s >= 13 ? '30,54 35.5,54 35.5,35 30,36' : '30,54 35.5,54 35.5,43 30,44'}
            fill={ribLight}
          />
          <Polygon
            points={s >= 13 ? '35.5,54 41,56 41,36 35.5,35' : '35.5,54 41,56 41,44 35.5,43'}
            fill={ribDark}
          />
        </G>
      ) : null}

      {/* Stage 13+: Left arm rounded dome peak + pale-gold spine notch */}
      {s >= 13 ? (
        <G>
          <Polygon points="30,36 35.5,32.5 41,36 35.5,37.5" fill={ribMid} />
          <Polygon points={diamondPoints(29.5, 44.5, 2.2, 2.4)} fill={acc.spineLight} />
        </G>
      ) : null}

      {/* Stage 9..11: Higher-right arm bud emerging */}
      {s >= 9 && s < 12 ? (
        <G>
          <Polygon points="68,48 77,49 78,53 68,53" fill={ribMid} />
          <Polygon points="68,53 78,53 76,57 68,56" fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 12+: Higher-right bent U-arm horizontal elbow */}
      {s >= 12 ? (
        <G>
          <Polygon points="68,46 84,46 90,42 90,51 68,51" fill={ribMid} />
          <Polygon points="68,51 90,51 85,56 68,56" fill={ribDark} />
          <Polygon points="90,42 85,46 85,56 90,51" fill={ribGroove} />
        </G>
      ) : null}

      {/* Stage 14+: Higher-right arm vertical shaft + asymmetric peak dome */}
      {s >= 14 ? (
        <G>
          <Polygon points="79,46 84.5,46 84.5,29 79,30" fill={ribMid} />
          <Polygon points="84.5,46 90,44 90,30 84.5,29" fill={ribDark} />
          <Polygon points="79,30 84.5,26 90,30 84.5,31.5" fill={ribLight} />
        </G>
      ) : null}

      {/* Stage 15+: Right arm sunlit inner rib bevel */}
      {s >= 15 ? <Polygon points="79,45 82.5,45 82.5,31 79,31" fill={ribLight} /> : null}

      {/* Stage 3+: Basal root-collar buttress flares anchoring firmly at (60, 83) */}
      {s >= 3 ? (
        <G>
          <Polygon points="48.5,84 52,75 53,84" fill={ribLight} />
          <Polygon points="68,75 71.5,84 67,84" fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 2+: Main 3-facet fluted saguaro monolith column */}
      {s >= 2 ? (
        <G>
          <Polygon points={`51.5,84 51.5,${topY} 56.5,${topY - 1} 56.5,84`} fill={ribLight} />
          <Polygon points={`56.5,84 56.5,${topY - 1} 63.5,${topY - 1} 63.5,84`} fill={ribMid} />
          <Polygon points={`63.5,84 63.5,${topY - 1} 68.5,${topY} 68.5,84`} fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 5+: Central raised fluted rib ridge & recessed shadow valley */}
      {s >= 5 ? (
        <G>
          <Polygon points={`55,83 55,${topY + 2} 58.2,${topY + 2} 58.2,83`} fill={ribRim} />
          <Polygon points={`61.8,83 61.8,${topY + 2} 65,${topY + 2} 65,83`} fill={ribGroove} />
        </G>
      ) : null}

      {/* Stage 11+: Monolith faceted crown dome cap */}
      {s >= 11 ? (
        <G>
          <Polygon points="51.5,23 56.5,19 60,22 56.5,24" fill={ribLight} />
          <Polygon points="56.5,19 63.5,19 63.5,24 56.5,24" fill={ribMid} />
          <Polygon points="63.5,19 68.5,23 63.5,24" fill={ribDark} />
        </G>
      ) : null}

      {/* Stage 4+: Lower pale-gold spine-ridge notches */}
      {s >= 4 ? (
        <G>
          <Polygon points={diamondPoints(51.2, 68, 2.2, 2.5)} fill={acc.spineLight} />
          <Polygon points={diamondPoints(68.8, 68, 2.2, 2.5)} fill={acc.spineShadow} />
        </G>
      ) : null}

      {/* Stage 7+: Mid-column pale-gold spine-ridge notches */}
      {s >= 7 ? (
        <G>
          <Polygon points={diamondPoints(51.2, 50, 2.2, 2.5)} fill={acc.spineLight} />
          <Polygon points={diamondPoints(68.8, 41, 2.2, 2.5)} fill={acc.spineShadow} />
        </G>
      ) : null}

      {/* Stage 15+: Upper-column pale-gold spine-ridge notches */}
      {s >= 15 ? (
        <G>
          <Polygon points={diamondPoints(51.2, 33, 2.2, 2.4)} fill={acc.spineLight} />
          <Polygon points={diamondPoints(68.8, 30, 2.2, 2.4)} fill={acc.spineShadow} />
        </G>
      ) : null}

      {/* Stage 16+: Outer arm spine-ridge notches & crown collar bevel */}
      {s >= 16 ? (
        <G>
          <Polygon points={diamondPoints(29.5, 56, 2.1, 2.3)} fill={acc.spineLight} />
          <Polygon points={diamondPoints(90.5, 37.5, 2.1, 2.3)} fill={acc.spineShadow} />
          <Polygon points="55,24 60,21 65,24 60,27" fill={ribLight} />
        </G>
      ) : null}

      {/* Stage 17+: Central peak vermilion-coral cactus blossom */}
      {s >= 17 ? (
        <G>
          <Polygon points="52,20 55.5,14 60,16.5 64.5,14 68,20 60,22" fill={bloomMid} />
          <Polygon points="54,19 57,15 60,17.2 63,15 66,19 60,20.5" fill={bloomHi} />
          <Polygon points={diamondPoints(60, 17.5, 2.6, 2.2)} fill={acc.pollenCore} />
        </G>
      ) : null}

      {/* Stage 18+: Left-arm peak vermilion-coral cactus blossom */}
      {s >= 18 ? (
        <G>
          <Polygon points="29,33.5 32,28 35.5,30 39,28 42,33.5 35.5,35" fill={bloomMid} />
          <Polygon points="31,32.5 33.5,29 35.5,31 37.5,29 40,32.5 35.5,33.8" fill={bloomHi} />
          <Polygon points={diamondPoints(35.5, 31.2, 2.1, 1.9)} fill={acc.pollenCore} />
        </G>
      ) : null}

      {/* Stage 19+: Right-arm peak vermilion-coral cactus blossom */}
      {s >= 19 ? (
        <G>
          <Polygon points="78,27 81,21.5 84.5,23.5 88,21.5 91,27 84.5,28.5" fill={bloomMid} />
          <Polygon points="80,26 82.5,22.5 84.5,24.5 86.5,22.5 89,26 84.5,27.2" fill={bloomHi} />
          <Polygon points={diamondPoints(84.5, 24.8, 2.1, 1.9)} fill={acc.pollenCore} />
        </G>
      ) : null}

      {/* Stage 20: Sunlit monolith crown rim gleam + floating desert-light motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="52.5,41 55.2,41 55.2,24 52.5,25" fill={acc.sunRim} fillOpacity={0.62} />
          {!isThumb ? (
            <G>
              <Polygon points={star4Points(21, 24, 4.2, 1.5)} fill={acc.moteBright} />
              <Polygon points={star4Points(99, 20, 4.1, 1.5)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(45, 16, 2.2, 2.8)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(74, 15, 2.0, 2.5)} fill={acc.moteBright} />
            </G>
          ) : null}
        </G>
      ) : null}
    </G>
  );
}

// ============================================================================
// 2. AGAVE — Canyon Agave (Agave americana)
// Wide, razor-pointed blue-jade succulent dagger rosette in 3 layered geometric
// tiers, pierced in Stages 13–19 by a towering century-plant coral flower spear.
// ============================================================================
function renderAgave({
  step,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: SculpturalRenderProps): React.ReactNode {
  const s = Math.max(0, Math.min(20, Math.floor(step)));
  if (s <= 0) return null;

  const acc = CULTIVAR_ACCENTS[cultivarTier];
  const bladeHi = palette.leafLight;
  const bladeMid = palette.leafPrimary;
  const bladeLo = palette.leafShadow;
  const stalkMid = palette.stemColor;
  const stalkHi = blendHex(palette.stemColor, acc.sunRim, 0.3);
  const stalkLo = blendHex(palette.stemColor, acc.barkShadowTint, 0.35);
  const bladeGleam = blendHex(palette.leafLight, acc.sunRim, 0.45);
  const bloomMid = palette.bloomColor;
  const bloomHi = palette.bloomLight;
  const haloOpacity = isHero ? 0.25 : 0.18;

  return (
    <G>
      {/* Stage 20 Back Botanical Radiance Halo (hidden on thumbs) */}
      {s >= 20 && !isThumb ? (
        <Polygon
          points="60,9 88,26 104,58 60,72 16,58 32,26"
          fill={acc.haloPrimary}
          fillOpacity={haloOpacity}
        />
      ) : null}

      {/* Stage 13+: Century-plant lower flower spear rising from rosette heart */}
      {s >= 13 ? (
        <G>
          <Polygon
            points={s >= 14 ? '56.5,74 57.5,20 60,20 60,74' : '56.5,74 57,41 60,41 60,74'}
            fill={stalkHi}
          />
          <Polygon
            points={s >= 14 ? '60,74 60,20 62.5,20 63.5,74' : '60,74 60,41 63,41 63.5,74'}
            fill={stalkLo}
          />
        </G>
      ) : null}

      {/* Stage 14+: Towering flower spear stem-bract scales */}
      {s >= 14 ? (
        <G>
          <Polygon points="57,51 50,45 57.5,46" fill={bladeMid} />
          <Polygon points="62.5,46 70,41 62.5,42" fill={stalkMid} />
          <Polygon points="57.5,36 52,31 58,32" fill={bladeHi} />
        </G>
      ) : null}

      {/* Stage 15+: Lower horizontal candelabra panicle arms */}
      {s >= 15 ? (
        <G>
          <Polygon points="57.5,39.5 41,38.5 41,42 57.5,43" fill={stalkHi} />
          <Polygon points="62.5,39.5 79,38.5 79,42 62.5,43" fill={stalkLo} />
        </G>
      ) : null}

      {/* Stage 16+: Upper horizontal candelabra panicle arms */}
      {s >= 16 ? (
        <G>
          <Polygon points="58,28.5 45,27.5 45,31 58,32" fill={stalkHi} />
          <Polygon points="62,28.5 75,27.5 75,31 62,32" fill={stalkLo} />
        </G>
      ) : null}

      {/* Stage 17+: Lower glowing vermilion-coral bract clusters */}
      {s >= 17 ? (
        <G>
          <Polygon points="35,38.5 42.5,33.5 50,38.5 46,41 39,41" fill={bloomMid} />
          <Polygon points="38,38 42.5,34.5 47,38 42.5,39.5" fill={bloomHi} />
          <Polygon points="70,38.5 77.5,33.5 85,38.5 81,41 74,41" fill={bloomMid} />
          <Polygon points="73,38 77.5,34.5 82,38 77.5,39.5" fill={bloomHi} />
        </G>
      ) : null}

      {/* Stage 18+: Upper glowing vermilion-coral bract clusters */}
      {s >= 18 ? (
        <G>
          <Polygon points="39,27.5 46.5,22.5 54,27.5 50,30 43,30" fill={bloomMid} />
          <Polygon points="42,27 46.5,23.5 51,27 46.5,28.5" fill={bloomHi} />
          <Polygon points="66,27.5 73.5,22.5 81,27.5 77,30 70,30" fill={bloomMid} />
          <Polygon points="69,27 73.5,23.5 78,27 73.5,28.5" fill={bloomHi} />
        </G>
      ) : null}

      {/* Stage 19+: Apex century-plant coral torch crown */}
      {s >= 19 ? (
        <G>
          <Polygon points="52,21 60,14 68,21 64,23.5 56,23.5" fill={bloomMid} />
          <Polygon points="55,20 60,15.5 65,20 60,22" fill={bloomHi} />
          <Polygon points={diamondPoints(60, 18.5, 2.5, 2.3)} fill={acc.pollenCore} />
        </G>
      ) : null}

      {/* TIER 1 (Stages 2–5): Wide sweeping low canyon rosette blades */}
      {s >= 5 ? (
        <G>
          <Polygon points="52,82 13,79 26,84 52,84" fill={bladeLo} />
          <Polygon points="68,82 107,79 94,84 68,84" fill={bladeLo} />
        </G>
      ) : null}

      {s >= 3 ? (
        <G>
          <Polygon points="56,77 19,69 36,77 56,82" fill={bladeHi} />
          <Polygon points="56,82 19,69 33,83 55,84" fill={bladeLo} />
        </G>
      ) : null}

      {s >= 4 ? (
        <G>
          <Polygon points="64,77 101,69 84,77 64,82" fill={bladeMid} />
          <Polygon points="64,82 101,69 87,83 65,84" fill={bladeLo} />
        </G>
      ) : null}

      {s >= 2 && s < 5 ? (
        <G>
          <Polygon points="56,78 39,75 45,83 56,83" fill={bladeHi} />
          <Polygon points="64,78 81,75 75,83 64,83" fill={bladeMid} />
        </G>
      ) : null}

      {/* TIER 2 (Stages 7–10): Mid-angle diagonal razor daggers */}
      {s >= 7 ? (
        <G>
          <Polygon points="56,76 22,53 38,67 56,80" fill={bladeHi} />
          <Polygon points="56,80 22,53 34,74 54,82" fill={bladeMid} />
        </G>
      ) : null}

      {s >= 8 ? (
        <G>
          <Polygon points="64,76 98,53 82,67 64,80" fill={bladeMid} />
          <Polygon points="64,80 98,53 86,74 66,82" fill={bladeLo} />
        </G>
      ) : null}

      {s >= 9 ? (
        <G>
          <Polygon points="57,75 34,44 47,62 57,79" fill={bladeHi} />
          <Polygon points="57,79 34,44 44,69 56,81" fill={bladeMid} />
        </G>
      ) : null}

      {s >= 10 ? (
        <G>
          <Polygon points="63,75 86,44 73,62 63,79" fill={bladeMid} />
          <Polygon points="63,79 86,44 76,69 64,81" fill={bladeLo} />
        </G>
      ) : null}

      {/* TIER 3 (Stages 1, 6, 11, 12): Upright inner rosette guard spears & heart */}
      {s >= 11 ? (
        <G>
          <Polygon points="58,76 47,42 54,62 58,80" fill={bladeHi} />
          <Polygon points="58,80 47,42 51,69 57,82" fill={bladeMid} />
        </G>
      ) : null}

      {s >= 12 ? (
        <G>
          <Polygon points="62,76 73,42 66,62 62,80" fill={bladeMid} />
          <Polygon points="62,80 73,42 69,69 63,82" fill={bladeLo} />
        </G>
      ) : null}

      {/* Stage 1+: Central succulent rosette core (grows sharper as stages rise) */}
      <Polygon points={s >= 12 ? '55,82 60,51 60,84' : '55,83 60,69 60,84'} fill={bladeHi} />
      <Polygon points={s >= 12 ? '60,51 65,82 60,84' : '60,69 65,83 60,84'} fill={bladeMid} />

      {/* Stage 6+: Sculpted front basal collar anchoring the wide star into the dish */}
      {s >= 6 ? (
        <G>
          <Polygon points="47,83 54,75 60,84" fill={bladeMid} />
          <Polygon points="60,84 66,75 73,83" fill={bladeLo} />
        </G>
      ) : null}

      {/* Stage 20: Sunlit turquoise blade keel glints + floating desert-star motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="24,55 37,65 39,68 25,58" fill={bladeGleam} />
          <Polygon points="36,46 47,60 49,63 37,49" fill={bladeGleam} />
          {!isThumb ? (
            <G>
              <Polygon points={star4Points(30, 26, 4.2, 1.5)} fill={acc.moteBright} />
              <Polygon points={star4Points(90, 24, 4.2, 1.5)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(45, 16, 2.2, 2.7)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(75, 16, 2.2, 2.7)} fill={acc.moteBright} />
            </G>
          ) : null}
        </G>
      ) : null}
    </G>
  );
}

// ============================================================================
// 3. JADE — Heirloom Jade (Crassula ovata)
// Thick, chubby ringed bronze-bark trunks forking into a miniature treasure
// tree clad in faceted jade coin leaves with sunlit ruby-coral edges & starry
// ivory blossom clusters.
// ============================================================================
function renderJade({
  step,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: SculpturalRenderProps): React.ReactNode {
  const s = Math.max(0, Math.min(20, Math.floor(step)));
  if (s <= 0) return null;

  const acc = CULTIVAR_ACCENTS[cultivarTier];
  const barkMid = palette.stemColor;
  const barkHi = blendHex(palette.stemColor, acc.barkSunTint, 0.34);
  const barkLo = blendHex(palette.stemColor, acc.barkShadowTint, 0.4);
  const ringBand = blendHex(palette.stemColor, acc.barkShadowTint, 0.56);
  const coinHi = palette.leafLight;
  const coinMid = palette.leafPrimary;
  const coinLo = palette.leafShadow;
  const rubyTip = palette.bloomColor;
  const blossomCore = palette.bloomLight;
  const haloOpacity = isHero ? 0.25 : 0.18;

  return (
    <G>
      {/* Stage 20 Back Botanical Radiance Halo (hidden on thumbs) */}
      {s >= 20 && !isThumb ? (
        <Polygon
          points="60,10 98,28 104,54 60,70 16,54 22,28"
          fill={acc.haloPrimary}
          fillOpacity={haloOpacity}
        />
      ) : null}

      {/* Stage 1..2: Chubby succulent baby stem shoot */}
      {s < 3 ? (
        <G>
          <Polygon points="55,84 56,74 60,73 60,84" fill={barkHi} />
          <Polygon points="60,73 64,74 65,84 60,84" fill={barkLo} />
        </G>
      ) : null}

      {/* Stage 3+: Thick chubby bronze-bark trunk with horizontal growth rings */}
      {s >= 3 ? (
        <G>
          <Polygon
            points={s >= 6 ? '51.5,84 54,48 60,46 60,84' : '52,84 54.5,61 60,60 60,84'}
            fill={barkHi}
          />
          <Polygon
            points={s >= 6 ? '60,46 66,48 68.5,84 60,84' : '60,60 65.5,61 68,84 60,84'}
            fill={barkLo}
          />
          {/* Lower chunky bark growth ring */}
          <Polygon points="52.5,73 67.5,73 68,76.4 52,76.4" fill={ringBand} />
        </G>
      ) : null}

      {/* Stage 6+: Upper bark growth ring & central woody Y-fork collar */}
      {s >= 6 ? (
        <G>
          <Polygon points="53.5,58 66.5,58 66.8,61.2 53.2,61.2" fill={ringBand} />
          <Polygon points="54,49 60,42 66,49 60,52" fill={barkMid} />
        </G>
      ) : null}

      {/* Stage 4+: Lower-left stout woody fork bough */}
      {s >= 4 ? (
        <G>
          <Polygon points="55,61 36,51 35,55 54,66" fill={barkHi} />
          <Polygon points="54,66 35,55 37,58.5 55,69" fill={barkLo} />
        </G>
      ) : null}

      {/* Stage 5+: Lower-right stout woody fork bough */}
      {s >= 5 ? (
        <G>
          <Polygon points="65,59 84,49 85,53 66,64" fill={barkMid} />
          <Polygon points="66,64 85,53 83,56.5 65,67" fill={barkLo} />
        </G>
      ) : null}

      {/* Stage 9+: Upper forked woody sub-branches */}
      {s >= 9 ? (
        <G>
          <Polygon points="57,49 41,35 44,32.5 59,45" fill={barkHi} />
          <Polygon points="63,48 79,34 76,31.5 61,44" fill={barkMid} />
        </G>
      ) : null}

      {/* Stage 2+: First basal twin jade coin leaves (stay as lower accent coins) */}
      {s >= 2 ? (
        <G>
          <Polygon points={hexCoinPoints(48, 70, 7.2, 4.4, -18)} fill={coinHi} />
          <Polygon points={hexCoinPoints(72, 70, 7.2, 4.4, 18)} fill={coinMid} />
        </G>
      ) : null}

      {/* Stage 7+: Lower-left jade coin cluster */}
      {s >= 7 ? (
        <G>
          <Polygon points={hexCoinPoints(38, 56, 9.2, 5.8, -14)} fill={coinLo} />
          <Polygon points={hexCoinPoints(39, 51, 9.6, 6.0, -8)} fill={coinHi} />
        </G>
      ) : null}

      {/* Stage 8+: Lower-right jade coin cluster */}
      {s >= 8 ? (
        <G>
          <Polygon points={hexCoinPoints(82, 54, 9.2, 5.8, 14)} fill={coinLo} />
          <Polygon points={hexCoinPoints(81, 49, 9.6, 6.0, 8)} fill={coinMid} />
        </G>
      ) : null}

      {/* Stage 10+: Outer-left lush jade coin pad */}
      {s >= 10 ? (
        <G>
          <Polygon points={hexCoinPoints(25, 49, 9.0, 5.6, -20)} fill={coinMid} />
          <Polygon points={hexCoinPoints(29, 44, 8.8, 5.5, -10)} fill={coinHi} />
        </G>
      ) : null}

      {/* Stage 11+: Outer-right lush jade coin pad */}
      {s >= 11 ? (
        <G>
          <Polygon points={hexCoinPoints(95, 47, 9.0, 5.6, 20)} fill={coinLo} />
          <Polygon points={hexCoinPoints(91, 42, 8.8, 5.5, 10)} fill={coinMid} />
        </G>
      ) : null}

      {/* Stage 12+: Central heart jade coin canopy */}
      {s >= 12 ? (
        <G>
          <Polygon points={hexCoinPoints(60, 44, 10.2, 6.2, 0)} fill={coinMid} />
          <Polygon points={hexCoinPoints(58, 39, 9.2, 5.6, -6)} fill={coinHi} />
        </G>
      ) : null}

      {/* Stage 13+: Upper-left crown coin cluster */}
      {s >= 13 ? (
        <G>
          <Polygon points={hexCoinPoints(41, 35, 9.4, 5.8, -14)} fill={coinMid} />
          <Polygon points={hexCoinPoints(43, 30, 8.8, 5.4, -6)} fill={coinHi} />
        </G>
      ) : null}

      {/* Stage 14+: Upper-right crown coin cluster */}
      {s >= 14 ? (
        <G>
          <Polygon points={hexCoinPoints(79, 33, 9.4, 5.8, 14)} fill={coinLo} />
          <Polygon points={hexCoinPoints(77, 28, 8.8, 5.4, 6)} fill={coinMid} />
        </G>
      ) : null}

      {/* Stage 15+: Peak dome jade coin cluster */}
      {s >= 15 ? (
        <G>
          <Polygon points={hexCoinPoints(60, 29, 10.6, 6.2, 0)} fill={coinMid} />
          <Polygon points={hexCoinPoints(59, 24, 9.4, 5.4, -4)} fill={coinHi} />
        </G>
      ) : null}

      {/* Stage 16+: Sunlit ruby-coral coin edges (classic Crassula blush!) */}
      {s >= 16 ? (
        <G>
          <Polygon points="16.5,48.5 21,43 24,45.5 19.5,51.5" fill={rubyTip} />
          <Polygon points="34.5,29.5 40,24.5 43,27 37.5,32" fill={rubyTip} />
          <Polygon points="54,18.5 64,18.5 62,21.5 56,21.5" fill={rubyTip} />
          <Polygon points="96,40 102.5,45.5 99.5,48.5 93,43" fill={rubyTip} />
        </G>
      ) : null}

      {/* Stage 17+: Starry ivory blossom cluster #1 (Left Canopy) */}
      {s >= 17 ? (
        <G>
          <Polygon points={star4Points(29, 43, 5.2, 1.8)} fill={acc.ivoryBloom} />
          <Polygon points={diamondPoints(29, 43, 2.0, 2.0)} fill={blossomCore} />
          <Polygon points={star4Points(41, 31, 4.4, 1.5)} fill={acc.ivoryBloom} />
        </G>
      ) : null}

      {/* Stage 18+: Starry ivory blossom cluster #2 (Right Canopy) */}
      {s >= 18 ? (
        <G>
          <Polygon points={star4Points(90, 41, 5.2, 1.8)} fill={acc.ivoryBloom} />
          <Polygon points={diamondPoints(90, 41, 2.0, 2.0)} fill={blossomCore} />
          <Polygon points={star4Points(78, 29, 4.4, 1.5)} fill={acc.ivoryBloom} />
        </G>
      ) : null}

      {/* Stage 19+: Starry ivory blossom cluster #3 (Crown Peak) */}
      {s >= 19 ? (
        <G>
          <Polygon points={star4Points(60, 21, 5.8, 2.0)} fill={acc.ivoryBloom} />
          <Polygon points={diamondPoints(60, 21, 2.2, 2.2)} fill={acc.pollenCore} />
          <Polygon points={star4Points(51, 25, 4.2, 1.5)} fill={acc.ivoryBloom} />
          <Polygon points={star4Points(69, 24, 4.2, 1.5)} fill={acc.ivoryBloom} />
        </G>
      ) : null}

      {/* Stage 20: Sunlit jade crown luster + cultivar radiance motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="53,36 59,34 64,37 58,39" fill={acc.sunRim} fillOpacity={0.55} />
          {!isThumb ? (
            <G>
              <Polygon points={star4Points(22, 26, 4.2, 1.5)} fill={acc.moteBright} />
              <Polygon points={star4Points(98, 24, 4.2, 1.5)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(44, 16, 2.1, 2.6)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(76, 15, 2.1, 2.6)} fill={acc.moteBright} />
            </G>
          ) : null}
        </G>
      ) : null}
    </G>
  );
}

// ============================================================================
// 4. BAOBAB — Ancient Savanna Baobab (Adansonia digitata) — Cycle 1 Finale!
// Monumental swollen, fluted cinnamon-terracotta bottle trunk (widest at base,
// tapering upward!), stark gnarled sky-limbs, wide flat savanna table-canopy
// pads, and glowing ivory-gold starry night-flowers.
// ============================================================================
function renderBaobab({
  step,
  palette,
  cultivarTier,
  isThumb,
  isHero,
}: SculpturalRenderProps): React.ReactNode {
  const s = Math.max(0, Math.min(20, Math.floor(step)));
  if (s <= 0) return null;

  const acc = CULTIVAR_ACCENTS[cultivarTier];
  const barkLight = blendHex(palette.stemColor, acc.barkSunTint, 0.36);
  const barkWarm = blendHex(palette.stemColor, acc.barkWarmTint, 0.28);
  const barkMid = palette.stemColor;
  const barkShadow = blendHex(palette.stemColor, acc.barkShadowTint, 0.44);
  const barkCleft = blendHex(palette.stemColor, acc.barkShadowTint, 0.58);
  const canopyHi = palette.leafLight;
  const canopyMid = palette.leafPrimary;
  const canopyLo = palette.leafShadow;
  const bloomMid = palette.bloomColor;
  const bloomHi = palette.bloomLight;
  const haloOpacity = isHero ? 0.28 : 0.2;

  // Trunk neck rises from stage 4 to full bottle shoulder at stage 5+
  const neckY = s >= 5 ? 44 : 53;

  return (
    <G>
      {/* Stage 20 Grand Cycle-1-Finale Radiance Halo (hidden on thumbs) */}
      {s >= 20 && !isThumb ? (
        <Polygon
          points="60,8 103,24 109,46 60,64 11,46 17,24"
          fill={acc.haloPrimary}
          fillOpacity={haloOpacity}
        />
      ) : null}

      {/* Stage 1: Bulbous terracotta seedling caudex breaking soil */}
      {s === 1 ? (
        <G>
          <Polygon points="51,84 53,75 60,73 60,84" fill={barkLight} />
          <Polygon points="60,73 67,75 69,84 60,84" fill={barkShadow} />
        </G>
      ) : null}

      {/* Stage 2..3: Wide swollen young bottle caudex dome + tiny first twin sprouts */}
      {s >= 2 && s < 4 ? (
        <G>
          <Polygon points="45,84 47,71 55,66 55,84" fill={barkLight} />
          <Polygon points="55,84 55,66 65,66 65,84" fill={barkWarm} />
          <Polygon points="65,84 65,66 73,71 75,84" fill={barkShadow} />
          <Polygon points="60,67 51,61 54,66 60,68" fill={canopyHi} />
          <Polygon points="60,67 69,61 66,66 60,68" fill={canopyMid} />
        </G>
      ) : null}

      {/* Stage 3+: Monumental flared buttress root flutes anchoring wide into soil */}
      {s >= 3 ? (
        <G>
          <Polygon points="37,84 44,73 48,84" fill={barkLight} />
          <Polygon points="76,73 83,84 72,84" fill={barkShadow} />
        </G>
      ) : null}

      {/* Stage 4+: Monumental 4-flute swollen cinnamon-terracotta bottle trunk */}
      {s >= 4 ? (
        <G>
          {/* Flute 1 (Sunlit far-left swelling curve) */}
          <Polygon
            points={`42,84 42,71 46,59 50,${neckY} 54.5,${neckY} 51.5,60 50.5,84`}
            fill={barkLight}
          />
          {/* Flute 2 (Warm terracotta mid-left belly) */}
          <Polygon points={`50.5,84 51.5,60 54.5,${neckY} 60,${neckY} 60,84`} fill={barkWarm} />
          {/* Flute 3 (Rich cinnamon mid-right belly) */}
          <Polygon points={`60,84 60,${neckY} 65.5,${neckY} 68.5,60 69.5,84`} fill={barkMid} />
          {/* Flute 4 (Deep umber right-flank shadow) */}
          <Polygon
            points={`69.5,84 68.5,60 65.5,${neckY} 70,${neckY} 74,59 78,71 78,84`}
            fill={barkShadow}
          />
        </G>
      ) : null}

      {/* Stage 4..5: Young crown shoots atop bottle before stark sky-limbs emerge */}
      {s >= 4 && s < 6 ? (
        <G>
          <Polygon
            points={`60,${neckY + 1} 50,${neckY - 6} 53,${neckY - 1} 60,${neckY + 2}`}
            fill={canopyHi}
          />
          <Polygon
            points={`60,${neckY + 1} 70,${neckY - 6} 67,${neckY - 1} 60,${neckY + 2}`}
            fill={canopyMid}
          />
        </G>
      ) : null}

      {/* Stage 5+: Sunlit left-belly bark highlight & tapered bottle shoulder collar */}
      {s >= 5 ? (
        <G>
          <Polygon
            points="45.5,79 46.5,64 50,52 53,53 50,66 49.2,79"
            fill={acc.sunRim}
            fillOpacity={0.28}
          />
          <Polygon points="49.5,45 60,41.5 70.5,45 66,48.5 54,48.5" fill={barkWarm} />
        </G>
      ) : null}

      {/* Stage 10+: Sculpted bottle shadow-cleft flute & sunlit buttress bevel */}
      {s >= 10 ? (
        <G>
          <Polygon points="65,83 65.5,61 63.5,47 67,47 69,61 68.5,83" fill={barkCleft} />
          <Polygon points="40,84 44.5,75.5 47.5,84" fill={acc.sunRim} fillOpacity={0.25} />
        </G>
      ) : null}

      {/* Stage 6+: Stark gnarled left sky-limb */}
      {s >= 6 ? (
        <G>
          <Polygon points="52,47 35,41 22,34 24,31 37,37 54,43" fill={barkLight} />
          <Polygon points="52,47 35,41 22,34 25,36.5 36,43.5 53,50" fill={barkShadow} />
        </G>
      ) : null}

      {/* Stage 7+: Stark gnarled right sky-limb */}
      {s >= 7 ? (
        <G>
          <Polygon points="68,46 85,40 98,33 96,30 83,36 66,42" fill={barkWarm} />
          <Polygon points="68,46 85,40 98,33 95,35.5 84,42.5 67,49" fill={barkShadow} />
        </G>
      ) : null}

      {/* Stage 8+: Central forked upturned sky-limbs */}
      {s >= 8 ? (
        <G>
          <Polygon points="55,44 45,33 42,26 46,26 50,33 59,43" fill={barkLight} />
          <Polygon points="65,44 75,33 78,25 74,25 70,33 61,43" fill={barkMid} />
        </G>
      ) : null}

      {/* Stage 9+: Secondary gnarled sky-twigs & central summit spire fork */}
      {s >= 9 ? (
        <G>
          <Polygon points="37,39 31,30 34.5,29.5 40,38" fill={barkLight} />
          <Polygon points="83,38 89,29 85.5,28.5 80,37" fill={barkShadow} />
          <Polygon points="58,43 58.5,23 61.5,23 62,43" fill={barkWarm} />
        </G>
      ) : null}

      {/* Stage 16+: Secondary lower canopy shelf tufts beneath outer boughs */}
      {s >= 16 ? (
        <G>
          <Polygon points="17,39 27,34 38,39 28,42" fill={canopyLo} />
          <Polygon points="82,38 93,33 103,38 92,41" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 11+: Left wide flat savanna table-canopy pad */}
      {s >= 11 ? (
        <G>
          <Polygon points="12,33 21,28 40,28 47,33 29,34.5" fill={canopyHi} />
          <Polygon points="12,33 29,34.5 47,33 43,36.5 16,36.5" fill={canopyMid} />
          <Polygon points="16,36.5 43,36.5 39,38.5 20,38.5" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 12+: Right wide flat savanna table-canopy pad */}
      {s >= 12 ? (
        <G>
          <Polygon points="73,32 80,27 99,27 108,32 91,33.5" fill={canopyHi} />
          <Polygon points="73,32 91,33.5 108,32 104,35.5 77,35.5" fill={canopyMid} />
          <Polygon points="77,35.5 104,35.5 100,37.5 81,37.5" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 13+: Upper-left mid savanna table pad */}
      {s >= 13 ? (
        <G>
          <Polygon points="27,26 35,21 54,21 60,26 43,27.5" fill={canopyHi} />
          <Polygon points="27,26 43,27.5 60,26 56,29.5 31,29.5" fill={canopyMid} />
          <Polygon points="31,29.5 56,29.5 52,31.5 35,31.5" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 14+: Upper-right mid savanna table pad */}
      {s >= 14 ? (
        <G>
          <Polygon points="60,25 66,20 85,20 93,25 77,26.5" fill={canopyHi} />
          <Polygon points="60,25 77,26.5 93,25 89,28.5 64,28.5" fill={canopyMid} />
          <Polygon points="64,28.5 89,28.5 85,30.5 68,30.5" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 15+: Grand central savanna summit plateau */}
      {s >= 15 ? (
        <G>
          <Polygon points="37,20.5 46,15.5 74,15.5 83,20.5 60,22" fill={canopyHi} />
          <Polygon points="37,20.5 60,22 83,20.5 78,24 42,24" fill={canopyMid} />
          <Polygon points="42,24 78,24 73,26 47,26" fill={canopyLo} />
        </G>
      ) : null}

      {/* Stage 16+: Sunlit upper-left savanna horizon bevel */}
      {s >= 16 ? (
        <Polygon points="44,16.5 61,16.5 57,19.5 40,19.5" fill={acc.sunRim} fillOpacity={0.34} />
      ) : null}

      {/* Stage 17+: Glowing ivory-gold starry night-flowers (Left Canopy) */}
      {s >= 17 ? (
        <G>
          <Polygon points={star4Points(24, 31, 4.8, 1.7)} fill={bloomMid} />
          <Polygon points={diamondPoints(24, 31, 2.0, 2.0)} fill={bloomHi} />
          <Polygon points={star4Points(39, 24, 4.4, 1.5)} fill={bloomHi} />
        </G>
      ) : null}

      {/* Stage 18+: Glowing ivory-gold starry night-flowers (Right Canopy) */}
      {s >= 18 ? (
        <G>
          <Polygon points={star4Points(96, 30, 4.8, 1.7)} fill={bloomMid} />
          <Polygon points={diamondPoints(96, 30, 2.0, 2.0)} fill={bloomHi} />
          <Polygon points={star4Points(81, 23, 4.4, 1.5)} fill={bloomHi} />
        </G>
      ) : null}

      {/* Stage 19+: Crowning starry night-flowers atop the summit savanna plateau */}
      {s >= 19 ? (
        <G>
          <Polygon points={star4Points(60, 18, 5.4, 1.9)} fill={bloomHi} />
          <Polygon points={diamondPoints(60, 18, 2.1, 2.1)} fill={acc.pollenCore} />
          <Polygon points={star4Points(49, 19.5, 4.0, 1.4)} fill={bloomMid} />
        </G>
      ) : null}

      {/* Stage 20: Sunlit crown gleam + grand Cycle-1-finale savanna sky motes */}
      {s >= 20 ? (
        <G>
          <Polygon points="68,16.5 76,17.5 73,20.5 65,19.5" fill={acc.sunRim} fillOpacity={0.55} />
          {!isThumb ? (
            <G>
              <Polygon points={star4Points(18, 19, 4.4, 1.5)} fill={acc.moteBright} />
              <Polygon points={star4Points(102, 18, 4.4, 1.5)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(39, 12.5, 2.2, 2.7)} fill={acc.moteWarm} />
              <Polygon points={diamondPoints(81, 12.5, 2.2, 2.7)} fill={acc.moteBright} />
            </G>
          ) : null}
        </G>
      ) : null}
    </G>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function renderSculpturalSpecies(
  speciesId: 'cactus' | 'agave' | 'jade' | 'baobab',
  props: SculpturalRenderProps,
): React.ReactNode {
  switch (speciesId) {
    case 'cactus':
      return renderCactus(props);
    case 'agave':
      return renderAgave(props);
    case 'jade':
      return renderJade(props);
    case 'baobab':
      return renderBaobab(props);
  }
}
