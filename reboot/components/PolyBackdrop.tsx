import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { useWorldTheme, type WorldThemeId } from '@/reboot/theme';

type BackdropPalette = {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  farRidge: string;
  midRidgeLeft: string;
  midRidgeRight: string;
  nearRidge: string;
  nearShadow: string;
  accentFacet: string;
  starColor?: string;
};

const BACKDROP_THEMES: Record<WorldThemeId, BackdropPalette> = {
  atelier: {
    skyTop: '#F5F0E6',
    skyMid: '#F2E9DB',
    skyBottom: '#EDE1CE',
    farRidge: '#E7DCCB',
    midRidgeLeft: '#E1D4C0',
    midRidgeRight: '#EADFD0',
    nearRidge: '#DDD0BC',
    nearShadow: '#D4C5AF',
    accentFacet: '#E9C6B2',
  },
  obsidian: {
    skyTop: '#101322',
    skyMid: '#151A2E',
    skyBottom: '#1D223B',
    farRidge: '#1B213A',
    midRidgeLeft: '#222845',
    midRidgeRight: '#181E35',
    nearRidge: '#14192C',
    nearShadow: '#0F1324',
    accentFacet: '#2B3254',
    starColor: '#F3E9D2',
  },
  terrarium: {
    skyTop: '#EBF2EA',
    skyMid: '#E3EDE2',
    skyBottom: '#D8E7D8',
    farRidge: '#D1E1D1',
    midRidgeLeft: '#C6DAC8',
    midRidgeRight: '#D6E5D7',
    nearRidge: '#BFCFBF',
    nearShadow: '#B4C7B6',
    accentFacet: '#C5DDD3',
  },
  sunset: {
    skyTop: '#FAF0E4',
    skyMid: '#F8E6D4',
    skyBottom: '#F3D8C2',
    farRidge: '#EED0BA',
    midRidgeLeft: '#E9C3AA',
    midRidgeRight: '#F2D6C0',
    nearRidge: '#E3B99E',
    nearShadow: '#D9AC8F',
    accentFacet: '#EFA98C',
  },
};

/**
 * Full-viewport matte low-poly architectural horizon canvas.
 * Replaces flat polka dots with layered flat-shaded polygonal mountain planes
 * that sit quietly behind cards without competing for attention.
 */
export function PolyBackdrop() {
  const { themeId } = useWorldTheme();
  const c = BACKDROP_THEMES[themeId];

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`polySky-${themeId}`} x1="0" y1="0" x2="0.15" y2="1">
            <Stop offset="0%" stopColor={c.skyTop} />
            <Stop offset="58%" stopColor={c.skyMid} />
            <Stop offset="100%" stopColor={c.skyBottom} />
          </LinearGradient>
        </Defs>

        {/* Matte Paper Sky Wash */}
        <Rect x="0" y="0" width="1440" height="900" fill={`url(#polySky-${themeId})`} />

        {/* Subtle Top-Right Geometric Sky Facet Planes */}
        <Polygon
          points="860,0 1440,0 1440,260 1120,145"
          fill={c.accentFacet}
          opacity={c.starColor ? 0.24 : 0.22}
        />
        <Polygon
          points="1120,145 1440,260 1440,0"
          fill={c.farRidge}
          opacity={c.starColor ? 0.22 : 0.18}
        />

        {/* Crisp Diamond Star Facets for Twilight Ridge */}
        {c.starColor ? (
          <>
            <Polygon points="220,90 223,95 220,100 217,95" fill={c.starColor} opacity={0.55} />
            <Polygon points="440,140 442,144 440,148 438,144" fill={c.starColor} opacity={0.38} />
            <Polygon points="790,74 793,79 790,84 787,79" fill={c.starColor} opacity={0.48} />
            <Polygon
              points="1040,118 1043,124 1040,130 1037,124"
              fill={c.starColor}
              opacity={0.62}
            />
            <Polygon points="1280,82 1282,86 1280,90 1278,86" fill={c.starColor} opacity={0.45} />
            <Polygon points="610,192 612,195 610,198 608,195" fill={c.starColor} opacity={0.32} />
          </>
        ) : null}

        {/* Distant Low-Poly Mountain Range (Layer 1) */}
        <Polygon
          points="0,730 190,635 370,710 610,605 860,700 1090,618 1310,682 1440,630 1440,900 0,900"
          fill={c.farRidge}
          opacity={0.55}
        />
        <Polygon
          points="610,605 860,700 720,760 540,740"
          fill={c.accentFacet}
          opacity={c.starColor ? 0.25 : 0.26}
        />
        <Polygon
          points="1090,618 1310,682 1170,770 980,745"
          fill={c.midRidgeRight}
          opacity={0.45}
        />

        {/* Midground Faceted Ridges (Layer 2) */}
        <Polygon
          points="0,785 260,692 510,775 780,715 1040,792 1280,706 1440,765 1440,900 0,900"
          fill={c.midRidgeLeft}
          opacity={0.55}
        />
        <Polygon points="260,692 510,775 340,860 120,835" fill={c.midRidgeRight} opacity={0.42} />
        <Polygon points="1280,706 1440,765 1440,900 1160,900" fill={c.nearShadow} opacity={0.45} />

        {/* Foreground Grounded Low-Poly Valley Rim (Layer 3) */}
        <Polygon
          points="0,842 320,788 640,852 960,802 1240,855 1440,816 1440,900 0,900"
          fill={c.nearRidge}
          opacity={0.62}
        />
        <Polygon points="320,788 640,852 460,900 170,900" fill={c.nearShadow} opacity={0.35} />
        <Polygon points="960,802 1240,855 1070,900 830,900" fill={c.nearShadow} opacity={0.35} />
      </Svg>
    </View>
  );
}
