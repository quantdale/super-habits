import React from 'react';
import { G, Polygon } from 'react-native-svg';
import type { CultivarTier, PotTone, VesselShape } from '@/reboot/progression/botanicalCatalog';

export type CeramicPlanterSvgProps = {
  shape: VesselShape;
  tone: PotTone;
  cultivarTier?: CultivarTier;
  isMoist?: boolean;
  isThumb?: boolean;
  isHero?: boolean;
  /** Renders a crisp turquoise-teal water facet ring inside a dish vessel (default: true for cobalt dish / Lotus). */
  isWaterBasin?: boolean;
};

type Point = readonly [number, number];

type CeramicPalette = {
  specular: string;
  lit: string;
  mid: string;
  shadow: string;
  rimLight: string;
  rimMid: string;
  rimDark: string;
  foot: string;
  cavity: string;
};

type SoilPalette = {
  lit: string;
  mid: string;
  shadow: string;
};

type RimQuad = readonly [Point, Point, Point, Point];

type VesselGeometry = {
  outerShadow: string;
  innerShadow: string;
  cavity: string;
  soilLit: string;
  soilMid: string;
  soilShadow: string;
  soilHeroGlint: string;
  foot: string;
  footSeam: string;
  footLeftX: number;
  footRightX: number;
  bodySpecular: string;
  bodyLit: string;
  bodyMid: string;
  bodyShadow: string;
  underRimShadow: string;
  rimTop: RimQuad;
  rimBottom: RimQuad;
  glazePrimary: string;
  glazeSecondary: string;
  flutes?: readonly { points: string; fill: string; heroOnly?: boolean }[];
};

const CERAMIC_PALETTES: Record<PotTone, CeramicPalette> = {
  terracotta: {
    specular: '#F2A98E',
    lit: '#DF8163',
    mid: '#C56245',
    shadow: '#94422B',
    rimLight: '#EDA086',
    rimMid: '#CF6D50',
    rimDark: '#9F4B33',
    foot: '#7A3420',
    cavity: '#5E2818',
  },
  sandstone: {
    specular: '#FAF5EB',
    lit: '#EDE3D2',
    mid: '#D8C9B1',
    shadow: '#AE9C82',
    rimLight: '#F6EFE2',
    rimMid: '#E1D4BE',
    rimDark: '#B8A78D',
    foot: '#8E7E66',
    cavity: '#6B5D4A',
  },
  slate: {
    specular: '#9BA8C0',
    lit: '#78859E',
    mid: '#59657D',
    shadow: '#3D465A',
    rimLight: '#8F9CB5',
    rimMid: '#66738C',
    rimDark: '#475166',
    foot: '#2D3546',
    cavity: '#222836',
  },
  sage: {
    specular: '#B8D6C3',
    lit: '#8EB59E',
    mid: '#6C947D',
    shadow: '#4B6E5A',
    rimLight: '#A4C7B2',
    rimMid: '#7AA28B',
    rimDark: '#547864',
    foot: '#3A5747',
    cavity: '#2B4235',
  },
  ochre: {
    specular: '#F7D48C',
    lit: '#E6B35C',
    mid: '#CA923B',
    shadow: '#986921',
    rimLight: '#F2C777',
    rimMid: '#D6A049',
    rimDark: '#A47429',
    foot: '#7A5318',
    cavity: '#5B3C10',
  },
  cobalt: {
    specular: '#9AB4F2',
    lit: '#6E90DE',
    mid: '#4C6FC2',
    shadow: '#324E94',
    rimLight: '#86A4EA',
    rimMid: '#5B7ED0',
    rimDark: '#3A58A3',
    foot: '#253B73',
    cavity: '#1A2B57',
  },
};

const DRY_SOIL: SoilPalette = {
  lit: '#947A63',
  mid: '#78604C',
  shadow: '#5E4938',
};

const MOIST_SOIL: SoilPalette = {
  lit: '#593F2E',
  mid: '#422E21',
  shadow: '#2E1F16',
};

const VESSEL_GEOMETRY: Record<VesselShape, VesselGeometry> = {
  // Classic Urn: Rim x = 28..92, Foot x = 39..81, Height y = 82..113
  classic: {
    outerShadow: '34,112 88,112 93,114.6 84,117 38,117 30,114.6',
    innerShadow: '38.5,112 82.5,112 86,113.7 80.5,115.2 40.5,115.2 36,113.7',
    cavity: '30,83.2 45,82 75,82 90,83.2 87,87 33,87',
    soilLit: '33,84.4 48,81.4 60,80.4 55,84.8 34,84.8',
    soilMid: '60,80.4 72,81.4 70,84.8 54.6,84.8',
    soilShadow: '72,81.4 87,84.4 86,84.8 69.6,84.8',
    soilHeroGlint: '47,82.2 55.5,81 54.4,82.7 46.2,83.1',
    foot: '39,110 81,110 80,113 40,113',
    footSeam: '39.4,110 80.6,110 80.4,111.1 39.6,111.1',
    footLeftX: 39.2,
    footRightX: 80.8,
    bodyShadow: '71.1,88.8 89,88 87.5,97 80,110.2 68.1,110.2 70.6,97.5',
    bodyMid: '50.6,88.8 71.5,88.8 71,97.5 68.5,110.2 54.1,110.2 51.1,97.5',
    bodyLit: '36.1,88.4 51,88.8 51.5,97.5 54.5,110.2 43.6,110.2 37.4,97.2',
    bodySpecular: '31,88 36.5,88.4 37.8,97.2 44,110.2 40,110.2 32.5,97',
    underRimShadow: '31,88 46,88.8 74,88.8 89,88 88.6,91.4 73.8,91.8 46.2,91.2 31.3,90.2',
    rimTop: [
      [28, 83.2],
      [45, 84.1],
      [75, 84.1],
      [92, 83.2],
    ],
    rimBottom: [
      [29.5, 88],
      [45.8, 88.8],
      [74.2, 88.8],
      [90.5, 88],
    ],
    glazePrimary: '41.5,91.4 49.5,91.6 46.6,108.6 41.2,108.6',
    glazeSecondary: '53.2,91.8 56.4,91.8 53.2,108.6 50.6,108.6',
  },

  // Wide Shallow Basin: Rim x = 18..102, Foot x = 32..88, Height y = 88..113
  dish: {
    outerShadow: '26,112 96,112 101,114.6 91,117 31,117 22,114.6',
    innerShadow: '31,112 90,112 93.5,113.7 87.5,115.2 33.5,115.2 28.5,113.7',
    cavity: '20.5,89 38,88 82,88 99.5,89 96,93 24,93',
    soilLit: '24.5,89.6 44,84.2 60,82 54,90.3 25.5,90.3',
    soilMid: '60,82 76,84.2 74,90.3 53.6,90.3',
    soilShadow: '76,84.2 95.5,89.6 94.5,90.3 73.6,90.3',
    soilHeroGlint: '44,84.8 55,82.6 53.8,84.4 43.2,85.6',
    foot: '32,110 88,110 86.5,113 33.5,113',
    footSeam: '32.4,110 87.6,110 87.2,111.1 32.8,111.1',
    footLeftX: 32.2,
    footRightX: 87.8,
    bodyShadow: '73.6,94 98.5,93.2 95.5,102.2 86.5,110.2 69.6,110.2 72.4,102.6',
    bodyMid: '48.1,94 74,94 72.8,102.6 70,110.2 52.6,110.2 49.6,102.6',
    bodyLit: '29.1,93.6 48.5,94 50,102.6 53,110.2 39.1,110.2 31.6,102.4',
    bodySpecular: '21.5,93.2 29.5,93.6 32,102.4 39.5,110.2 33.5,110.2 24.5,102.2',
    underRimShadow: '21.5,93.2 44,94 76,94 98.5,93.2 97.5,96.4 75.8,96.8 44.2,96.2 22.3,95.4',
    rimTop: [
      [18, 89],
      [43, 89.9],
      [77, 89.9],
      [102, 89],
    ],
    rimBottom: [
      [19.6, 93.2],
      [43.8, 94],
      [76.2, 94],
      [100.4, 93.2],
    ],
    glazePrimary: '35,96.3 45.5,96.5 42.5,108.8 36.2,108.8',
    glazeSecondary: '50.5,96.6 54.4,96.6 51.2,108.8 48.2,108.8',
  },

  // Tall Sleek Cylinder: Rim x = 34..86, Foot x = 38..82, Height y = 80..113
  fluted: {
    outerShadow: '33,112 89,112 94,114.6 85,117 37,117 29,114.6',
    innerShadow: '37.5,112 83.5,112 86.5,113.7 81.5,115.2 39.5,115.2 35.5,113.7',
    cavity: '35.5,81.2 46,80 74,80 84.5,81.2 82,85 38,85',
    soilLit: '37.5,83.2 49,80.8 60,79.8 55.5,83.6 38.5,83.6',
    soilMid: '60,79.8 71,80.8 69.5,83.6 55.1,83.6',
    soilShadow: '71,80.8 82.5,83.2 81.5,83.6 69.1,83.6',
    soilHeroGlint: '48,81.4 55.8,80.4 54.8,81.9 47.4,82.2',
    foot: '38,110 82,110 81,113 39,113',
    footSeam: '38.3,110 81.7,110 81.5,111.1 38.5,111.1',
    footLeftX: 38.2,
    footRightX: 81.8,
    bodyShadow: '69.6,86.9 84,86.2 82.5,98.2 81,110.2 68.4,110.2 69,98.6',
    bodyMid: '52.6,86.9 70,86.9 69.4,98.6 68.8,110.2 53.8,110.2 53.2,98.6',
    bodyLit: '40.6,86.6 53,86.9 53.6,98.6 54.2,110.2 42.8,110.2 41.7,98.4',
    bodySpecular: '36,86.2 41,86.6 42.1,98.4 43.2,110.2 39,110.2 37.5,98.2',
    underRimShadow: '36,86.2 48,86.9 72,86.9 84,86.2 83.6,89.4 71.8,89.8 48.2,89.3 36.2,88.4',
    rimTop: [
      [34, 81.4],
      [47.5, 82.1],
      [72.5, 82.1],
      [86, 81.4],
    ],
    rimBottom: [
      [35.2, 86.2],
      [48.2, 86.9],
      [71.8, 86.9],
      [84.8, 86.2],
    ],
    glazePrimary: '44,89.6 50.8,89.8 49.4,108.8 44.2,108.8',
    glazeSecondary: '54.2,89.8 57,89.8 55.2,108.8 52.8,108.8',
    flutes: [
      { points: '45.4,89.4 47.1,89.5 47.9,109.4 46.3,109.4', fill: 'rgba(255, 255, 255, 0.11)' },
      { points: '47.1,89.5 48.5,89.5 49.3,109.4 47.9,109.4', fill: 'rgba(16, 10, 6, 0.08)' },
      { points: '59.4,89.6 61.1,89.6 61.1,109.4 59.5,109.4', fill: 'rgba(255, 255, 255, 0.09)' },
      { points: '61.1,89.6 62.6,89.6 62.5,109.4 61.1,109.4', fill: 'rgba(16, 10, 6, 0.10)' },
      {
        points: '74.2,89.4 75.7,89.3 74.4,109.4 73,109.4',
        fill: 'rgba(16, 10, 6, 0.12)',
        heroOnly: true,
      },
    ],
  },
};

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function quadPoints(a: Point, b: Point, c: Point, d: Point): string {
  return `${fmt(a[0])},${fmt(a[1])} ${fmt(b[0])},${fmt(b[1])} ${fmt(c[0])},${fmt(c[1])} ${fmt(d[0])},${fmt(d[1])}`;
}

function rimBandFacets(
  rimTop: RimQuad,
  rimBottom: RimQuad,
  tStart: number,
  tEnd: number,
): { left: string; mid: string; right: string } {
  const top0 = lerpPoint(rimTop[0], rimBottom[0], tStart);
  const top1 = lerpPoint(rimTop[1], rimBottom[1], tStart);
  const top2 = lerpPoint(rimTop[2], rimBottom[2], tStart);
  const top3 = lerpPoint(rimTop[3], rimBottom[3], tStart);

  const bot0 = lerpPoint(rimTop[0], rimBottom[0], tEnd);
  const bot1 = lerpPoint(rimTop[1], rimBottom[1], tEnd);
  const bot2 = lerpPoint(rimTop[2], rimBottom[2], tEnd);
  const bot3 = lerpPoint(rimTop[3], rimBottom[3], tEnd);

  // Subtle 0.3px overlap on interior shared vertical seams prevents subpixel anti-alias cracks
  const top1Overlap: Point = [top1[0] - 0.3, top1[1]];
  const bot1Overlap: Point = [bot1[0] - 0.3, bot1[1]];
  const top2Overlap: Point = [top2[0] - 0.3, top2[1]];
  const bot2Overlap: Point = [bot2[0] - 0.3, bot2[1]];

  return {
    right: quadPoints(top2Overlap, top3, bot3, bot2Overlap),
    mid: quadPoints(top1Overlap, top2, bot2, bot1Overlap),
    left: quadPoints(top0, top1, bot1, bot0),
  };
}

/**
 * Sculpted 12-polygon low-poly ceramic planter for the Living Botanical Conservatory
 * (`viewBox="0 0 120 120"`, fixed 315° top-left key light, soil root anchor `(60, 83)`,
 * ground contact baseline `y = 113`).
 */
export function CeramicPlanterSvg({
  shape,
  tone,
  cultivarTier = 'classic',
  isMoist = false,
  isThumb = false,
  isHero = false,
  isWaterBasin,
}: CeramicPlanterSvgProps) {
  const palette = CERAMIC_PALETTES[tone];
  const soil = isMoist ? MOIST_SOIL : DRY_SOIL;
  const geom = VESSEL_GEOMETRY[shape];
  const showWaterBasin = shape === 'dish' && (isWaterBasin ?? tone === 'cobalt');

  const rimFacets = rimBandFacets(geom.rimTop, geom.rimBottom, 0, 1);
  const rimHeroCatchlight = isHero
    ? quadPoints(
        geom.rimTop[0],
        geom.rimTop[1],
        lerpPoint(geom.rimTop[1], geom.rimBottom[1], 0.2),
        lerpPoint(geom.rimTop[0], geom.rimBottom[0], 0.2),
      )
    : null;

  const rimCenterY =
    (geom.rimTop[1][1] + geom.rimTop[2][1] + geom.rimBottom[1][1] + geom.rimBottom[2][1]) / 4;

  const renderSoilOrBasin = () => {
    if (showWaterBasin) {
      return (
        <G>
          {/* Crisp turquoise-teal water facet ring inside the cobalt dish basin */}
          <Polygon points="22.2,89.4 42,88.3 60,88.3 53,90.8 24,90.8" fill="#5BE0DA" />
          <Polygon points="59.6,88.3 79,88.4 75,90.8 52.6,90.8" fill="#2BB5B2" />
          <Polygon points="78.6,88.4 97.8,89.4 96,90.8 74.6,90.8" fill="#1A8B8E" />

          {/* Sunlit water-ring specular ripples */}
          <Polygon points="26.5,89.5 39,88.7 44.5,89.1 34,89.9" fill="rgba(198, 252, 248, 0.78)" />
          {!isThumb ? (
            <Polygon
              points="77.5,89 89.5,89.2 92,89.8 79.5,89.7"
              fill="rgba(124, 236, 229, 0.45)"
            />
          ) : null}

          {/* Central aquatic silt mound anchoring Lotus stems cleanly at (60, 83) */}
          <Polygon points="41.5,89.4 51,84.2 60,82.4 56,89.8 42.5,89.8" fill={soil.lit} />
          <Polygon points="60,82.4 69,84.2 67.5,89.8 55.6,89.8" fill={soil.mid} />
          <Polygon points="69,84.2 78.5,89.4 77.5,89.8 67.1,89.8" fill={soil.shadow} />

          {/* Crisp pale-cyan meniscus rim around the central aquatic island */}
          <Polygon
            points="39.5,89.4 60,90 80.5,89.4 78.8,90.2 60,90.7 41.2,90.2"
            fill="rgba(168, 248, 242, 0.68)"
          />
        </G>
      );
    }

    return (
      <G>
        {/* 3-facet sculpted soil mound (enveloping root anchor at 60, 83) */}
        <Polygon points={geom.soilLit} fill={soil.lit} />
        <Polygon points={geom.soilMid} fill={soil.mid} />
        <Polygon points={geom.soilShadow} fill={soil.shadow} />
        {isHero ? <Polygon points={geom.soilHeroGlint} fill="rgba(255, 242, 224, 0.14)" /> : null}
      </G>
    );
  };

  const renderBodyCultivarGlaze = () => {
    if (isThumb || cultivarTier === 'classic') return null;

    if (cultivarTier === 'golden') {
      return (
        <G>
          <Polygon points={geom.glazePrimary} fill="rgba(255, 240, 196, 0.18)" />
          {isHero ? (
            <Polygon points={geom.glazeSecondary} fill="rgba(255, 248, 224, 0.20)" />
          ) : null}
        </G>
      );
    }

    if (cultivarTier === 'moonlit') {
      return (
        <G>
          <Polygon points={geom.glazePrimary} fill="rgba(232, 244, 255, 0.20)" />
          {isHero ? (
            <Polygon points={geom.glazeSecondary} fill="rgba(244, 250, 255, 0.22)" />
          ) : null}
        </G>
      );
    }

    // royal: diagonal kiln-glaze gleam across body
    return (
      <G>
        <Polygon points={geom.glazePrimary} fill="rgba(255, 242, 204, 0.20)" />
        {isHero ? <Polygon points={geom.glazeSecondary} fill="rgba(222, 206, 255, 0.16)" /> : null}
      </G>
    );
  };

  const renderFootCultivarTrim = () => {
    if (cultivarTier !== 'royal') return null;

    const midX = 60;
    const leftTrim = `${fmt(geom.footLeftX)},110.3 ${midX},110.3 ${midX},111.7 ${fmt(geom.footLeftX + 0.4)},111.7`;
    const rightTrim = `${midX - 0.3},110.3 ${fmt(geom.footRightX)},110.3 ${fmt(geom.footRightX - 0.4)},111.7 ${midX - 0.3},111.7`;

    return (
      <G>
        <Polygon points={rightTrim} fill="#B8861B" />
        <Polygon points={leftTrim} fill="#FFD76A" />
      </G>
    );
  };

  const renderRimCultivarMetalwork = () => {
    if (cultivarTier === 'classic') return null;

    if (cultivarTier === 'golden') {
      const band = rimBandFacets(geom.rimTop, geom.rimBottom, 0.52, 0.9);
      const glint = !isThumb ? rimBandFacets(geom.rimTop, geom.rimBottom, 0.52, 0.65) : null;
      return (
        <G>
          <Polygon points={band.right} fill="#C48C21" />
          <Polygon points={band.mid} fill="#DEA836" />
          <Polygon points={band.left} fill="#F5C85B" />
          {glint ? <Polygon points={glint.left} fill="rgba(255, 246, 206, 0.65)" /> : null}
        </G>
      );
    }

    if (cultivarTier === 'moonlit') {
      const band = rimBandFacets(geom.rimTop, geom.rimBottom, 0.52, 0.9);
      const glint = !isThumb ? rimBandFacets(geom.rimTop, geom.rimBottom, 0.52, 0.65) : null;
      return (
        <G>
          <Polygon points={band.right} fill="#8FA8BD" />
          <Polygon points={band.mid} fill="#B8CBDB" />
          <Polygon points={band.left} fill="#E3EEF5" />
          {glint ? <Polygon points={glint.left} fill="rgba(248, 252, 255, 0.72)" /> : null}
        </G>
      );
    }

    // royal: deep royal-cobalt enamel inlaid between 24k gold filigree bands
    const enamel = rimBandFacets(geom.rimTop, geom.rimBottom, 0.28, 0.78);
    const upperGold = rimBandFacets(geom.rimTop, geom.rimBottom, 0.14, 0.32);
    const lowerGold = rimBandFacets(geom.rimTop, geom.rimBottom, 0.74, 0.94);

    const cy = rimCenterY;
    const centerDiamondLeft = `60,${fmt(cy - 1.7)} 58,${fmt(cy)} 60,${fmt(cy + 1.7)}`;
    const centerDiamondRight = `60,${fmt(cy - 1.7)} 62,${fmt(cy)} 60,${fmt(cy + 1.7)}`;

    const leftMidX = (geom.rimTop[0][0] + geom.rimTop[1][0]) / 2;
    const rightMidX = (geom.rimTop[2][0] + geom.rimTop[3][0]) / 2;
    const flankY = cy - 0.3;

    return (
      <G>
        {/* Royal-cobalt recessed enamel inlay */}
        <Polygon points={enamel.right} fill="#172561" />
        <Polygon points={enamel.mid} fill="#24388C" />
        <Polygon points={enamel.left} fill="#354EB3" />

        {/* Upper 24k gold filigree rail */}
        <Polygon points={upperGold.right} fill="#B8861B" />
        <Polygon points={upperGold.mid} fill="#E0B038" />
        <Polygon points={upperGold.left} fill="#FFD76A" />

        {/* Lower 24k gold filigree rail */}
        <Polygon points={lowerGold.right} fill="#B8861B" />
        <Polygon points={lowerGold.mid} fill="#E0B038" />
        <Polygon points={lowerGold.left} fill="#FFD76A" />

        {/* Faceted 24k gold filigree crest studs */}
        {!isThumb ? (
          <G>
            <Polygon points={centerDiamondRight} fill="#FFD76A" />
            <Polygon points={centerDiamondLeft} fill="#FFF0B3" />
            {isHero ? (
              <G>
                <Polygon
                  points={`${fmt(leftMidX)},${fmt(flankY - 1.2)} ${fmt(leftMidX + 1.3)},${fmt(flankY)} ${fmt(leftMidX)},${fmt(flankY + 1.2)} ${fmt(leftMidX - 1.3)},${fmt(flankY)}`}
                  fill="#FFE89E"
                />
                <Polygon
                  points={`${fmt(rightMidX)},${fmt(flankY - 1.2)} ${fmt(rightMidX + 1.3)},${fmt(flankY)} ${fmt(rightMidX)},${fmt(flankY + 1.2)} ${fmt(rightMidX - 1.3)},${fmt(flankY)}`}
                  fill="#D4A028"
                />
              </G>
            ) : null}
          </G>
        ) : null}
      </G>
    );
  };

  return (
    <G>
      {/* 1-2. Dual-layer soft geometric ground contact shadow (y = 112..117) */}
      <Polygon points={geom.outerShadow} fill="rgba(18, 14, 22, 0.10)" />
      <Polygon points={geom.innerShadow} fill="rgba(16, 12, 20, 0.20)" />

      {/* 3. Inner clay basin cavity behind soil */}
      <Polygon points={geom.cavity} fill={palette.cavity} />

      {/* Soil mound (or turquoise-teal water facet ring for Lotus dish basin) */}
      {renderSoilOrBasin()}

      {/* 4. Recessed ceramic foot ring (y = 110..113) */}
      <Polygon points={geom.foot} fill={palette.foot} />
      {!isThumb ? <Polygon points={geom.footSeam} fill="rgba(16, 10, 6, 0.22)" /> : null}
      {renderFootCultivarTrim()}

      {/* 5-8. 4-facet tapered cylindrical ceramic body (315° top-left key light) */}
      <Polygon points={geom.bodyShadow} fill={palette.shadow} />
      <Polygon points={geom.bodyMid} fill={palette.mid} />
      <Polygon points={geom.bodyLit} fill={palette.lit} />
      <Polygon points={geom.bodySpecular} fill={palette.specular} />

      {/* Subtle architectural fluting ribs for fluted tall vessels */}
      {!isThumb && geom.flutes
        ? geom.flutes.map((flute, idx) =>
            flute.heroOnly && !isHero ? null : (
              <Polygon key={idx} points={flute.points} fill={flute.fill} />
            ),
          )
        : null}

      {/* Cultivar kiln-glaze body sheen */}
      {renderBodyCultivarGlaze()}

      {/* 9. Crisp under-rim cast shadow strip */}
      <Polygon points={geom.underRimShadow} fill="rgba(16, 10, 6, 0.24)" />

      {/* 10-12. 3-facet overhanging sculpted rim collar */}
      <Polygon points={rimFacets.right} fill={palette.rimDark} />
      <Polygon points={rimFacets.mid} fill={palette.rimMid} />
      <Polygon points={rimFacets.left} fill={palette.rimLight} />
      {rimHeroCatchlight ? (
        <Polygon points={rimHeroCatchlight} fill="rgba(255, 255, 255, 0.28)" />
      ) : null}

      {/* Cultivar rim metalwork upgrades */}
      {renderRimCultivarMetalwork()}
    </G>
  );
}
