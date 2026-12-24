import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { useTextScale } from '@/core/ui/useTextScale';
import { formatFocusClock } from '@/features/pomodoro/pomodoro.domain';
import { STUDIO_RADIUS, STUDIO_TYPE, bigNumber } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';

// The scene is night in every world, so its inks do not follow the palette.
export const NIGHT = {
  sky: '#1A2037',
  ink: '#FFFFFF',
  soft: 'rgba(255,255,255,0.78)',
  control: 'rgba(255,255,255,0.14)',
  moon: '#F7E3B5',
} as const;

const PADDING = 20;
/** Center of the dome in the artwork, from its left edge. */
const DOME_X = 0.36;
const MOON = 13;

/**
 * The clock in the observatory's night sky. A paper moon crosses above the dome: where it is on
 * its way over is how much of the session has passed.
 */
export function FocusSky({
  height,
  elapsedSec,
  durationMin,
  dimmed,
  caption,
  children,
}: {
  height: number;
  elapsedSec: number;
  durationMin: number;
  dimmed: boolean;
  caption: string;
  /** What the session is for, above the moon's path. */
  children: React.ReactNode;
}) {
  const textScale = useTextScale();
  const [width, setWidth] = useState(350);
  const [headerHeight, setHeaderHeight] = useState(76);

  const totalSec = durationMin * 60;
  const extraSec = elapsedSec - totalSec;
  const over = extraSec >= 0;
  const clock =
    extraSec > 0 ? `+${formatFocusClock(extraSec)}` : formatFocusClock(totalSec - elapsedSec);
  const progress = Math.min(1, elapsedSec / totalSec);

  const arcTop = PADDING + headerHeight + MOON + 6;
  const rise = Math.max(118, Math.min(196, height - arcTop - 92));
  const reach = Math.min(width / 2 - PADDING - MOON, rise * 1.05);
  const horizon = arcTop + rise;
  const center = width / 2;
  const angle = Math.PI * (1 - progress);
  const moonX = center + Math.cos(angle) * reach;
  const moonY = horizon - Math.sin(angle) * rise;
  const arc = `A ${reach} ${rise} 0 0 1`;

  // The clock already fills its arc, so enlarged text may only grow it a little.
  const size =
    (Math.min(rise * 0.46, 84, (reach * 1.45) / (clock.length * 0.56)) *
      Math.min(textScale, 1.12)) /
    textScale;
  const clockTop = arcTop + rise * 0.26;
  const artWidth = Math.max(width * 1.42, 420);
  const artTop = clockTop + size * 1.08 * textScale + 22 * textScale - artWidth * 0.028;

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        minHeight: Math.max(height, horizon + 74),
        borderRadius: STUDIO_RADIUS.block,
        overflow: 'hidden',
        backgroundColor: NIGHT.sky,
      }}
    >
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <Image
          source={STUDIO_ART.focusObservatory}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            top: artTop,
            left: center - artWidth * DOME_X,
            width: artWidth,
            height: artWidth * 0.75,
            opacity: dimmed ? 0.45 : 1,
          }}
        />
        <LinearGradient
          colors={[NIGHT.sky, 'rgba(26,32,55,0)']}
          style={{ position: 'absolute', top: artTop - 1, left: 0, right: 0, height: 74 }}
        />
        <Svg width={width} height={horizon + MOON + 8} style={{ position: 'absolute', top: 0 }}>
          <Path
            d={`M ${center - reach} ${horizon} ${arc} ${center + reach} ${horizon}`}
            fill="none"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth={2}
            strokeDasharray="1 8"
            strokeLinecap="round"
          />
          {progress > 0 ? (
            <Path
              d={`M ${center - reach} ${horizon} ${arc} ${moonX} ${moonY}`}
              fill="none"
              stroke={NIGHT.moon}
              strokeWidth={3}
              strokeLinecap="round"
            />
          ) : null}
          <Circle cx={moonX} cy={moonY} r={MOON + 6} fill="rgba(247,227,181,0.18)" />
          <Circle cx={moonX} cy={moonY} r={MOON} fill={NIGHT.moon} />
          <Polygon
            points={`${moonX + 2},${moonY - 12.5} ${moonX + 12.5},${moonY - 2} ${moonX + 8},${moonY + 10} ${moonX + 1},${moonY + 1}`}
            fill="#E3C88E"
          />
        </Svg>
      </View>

      <View
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        style={{ margin: PADDING }}
      >
        {children}
      </View>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: clockTop, left: 0, right: 0, alignItems: 'center' }}
      >
        <Text
          style={[
            bigNumber(size),
            { fontVariant: ['tabular-nums'], color: over ? NIGHT.moon : NIGHT.ink },
          ]}
        >
          {clock}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[
            STUDIO_TYPE.label,
            { maxWidth: reach * 1.8, textAlign: 'center', color: NIGHT.soft },
          ]}
        >
          {caption}
        </Text>
      </View>
    </View>
  );
}
