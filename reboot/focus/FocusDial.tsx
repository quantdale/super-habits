import React, { useId } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTextScale } from '@/core/ui/useTextScale';
import { formatFocusClock } from '@/features/pomodoro/pomodoro.domain';
import { MONO_FONT } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';

// The top row of the observatory artwork, so its sky can continue behind the clock.
const SKY = '#1A2037';
const TICKS = Array.from({ length: 60 }, (_, i) => i);

/**
 * The clock sits in the observatory's night sky, and a paper moon rides the
 * ring: where it is on its way round is how much of the session has passed.
 */
export function FocusDial({
  size,
  elapsedSec,
  durationMin,
  dimmed,
}: {
  size: number;
  elapsedSec: number;
  durationMin: number;
  dimmed: boolean;
}) {
  const textScale = useTextScale();
  const uid = useId().replace(/:/g, '');
  const totalSec = durationMin * 60;
  const extraSec = elapsedSec - totalSec;
  const over = extraSec >= 0;
  const clock =
    extraSec > 0 ? `+${formatFocusClock(extraSec)}` : formatFocusClock(totalSec - elapsedSec);

  const center = size / 2;
  const ring = center - 17;
  const circumference = 2 * Math.PI * ring;
  const progress = Math.min(1, elapsedSec / totalSec);
  const angle = progress * 2 * Math.PI - Math.PI / 2;
  const accent = over ? '#CAF63A' : '#A98BFF';

  const sky = size - 52;
  // The clock already fills the dial, so enlarged text may only grow it to the ring.
  const clockScale = Math.min(textScale, 1.15) / textScale;
  const artWidth = sky * 1.42;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <View
          style={{
            position: 'absolute',
            top: 26,
            left: 26,
            width: sky,
            height: sky,
            borderRadius: sky / 2,
            overflow: 'hidden',
            backgroundColor: SKY,
          }}
        >
          <Image
            source={STUDIO_ART.focusObservatory}
            resizeMode="stretch"
            style={{
              position: 'absolute',
              top: sky * 0.37,
              // Center the dome, which sits left of center in the artwork.
              left: sky / 2 - artWidth * 0.36,
              width: artWidth,
              height: artWidth * 0.75,
              opacity: dimmed ? 0.5 : 1,
            }}
          />
          <Svg
            width={sky}
            height={sky * 0.2}
            style={{ position: 'absolute', top: sky * 0.365, left: 0 }}
          >
            <Defs>
              <SvgGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={SKY} stopOpacity={1} />
                <Stop offset="1" stopColor={SKY} stopOpacity={0} />
              </SvgGradient>
            </Defs>
            <Rect width={sky} height={sky * 0.2} fill={`url(#sky-${uid})`} />
          </Svg>
        </View>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {TICKS.map((i) => {
            const a = (i / 60) * 2 * Math.PI;
            const major = i % 5 === 0;
            const inner = center - (major ? 7 : 5);
            return (
              <Line
                key={i}
                x1={center + Math.cos(a) * inner}
                y1={center + Math.sin(a) * inner}
                x2={center + Math.cos(a) * (center - 1)}
                y2={center + Math.sin(a) * (center - 1)}
                stroke={major ? '#C99A55' : 'rgba(255,255,255,0.22)'}
                strokeWidth={major ? 2 : 1}
                strokeLinecap="round"
              />
            );
          })}
          <Circle
            cx={center}
            cy={center}
            r={ring}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={9}
            fill="none"
          />
          <Circle
            cx={center}
            cy={center}
            r={ring}
            stroke={accent}
            strokeWidth={9}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - progress)}
            fill="none"
            transform={`rotate(-90 ${center} ${center})`}
          />
          <Circle
            cx={center + Math.cos(angle) * ring}
            cy={center + Math.sin(angle) * ring}
            r={8}
            fill="#F7E3B5"
            stroke="#1C1A2C"
            strokeWidth={2}
          />
        </Svg>
      </View>
      <Text
        style={{
          position: 'absolute',
          top: 26 + sky * 0.13,
          fontFamily: MONO_FONT,
          fontWeight: '800',
          fontSize: Math.min(sky * 0.25, (sky * 0.84) / (clock.length * 0.6)) * clockScale,
          lineHeight: sky * 0.32 * clockScale,
          letterSpacing: -1,
          fontVariant: ['tabular-nums'],
          color: over ? '#CAF63A' : '#FFFFFF',
        }}
      >
        {clock}
      </Text>
    </View>
  );
}
