import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import type { HabitIcon } from '@/core/db/types';
import { useWorldTheme } from '@/reboot/theme';
import {
  resolveAccessibleAccentText,
  resolveHabitIconGlyph,
  resolveOnAccentFg,
} from '@/reboot/components/habits/habitVisuals';

/**
 * Crisp architectural emblem medallion with a circular daily progress ring.
 */
export function HabitProgressMedallion({
  icon,
  color,
  ratio,
  done,
  isRestDay,
  size = 56,
}: {
  icon: HabitIcon;
  color: string;
  ratio: number;
  done: boolean;
  isRestDay?: boolean;
  size?: number;
}) {
  const { palette } = useWorldTheme();
  const strokeWidth = size >= 64 ? 4.5 : 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, ratio));
  const strokeDashoffset = circumference * (1 - clamped);
  const innerSize = size - strokeWidth * 2 - 6;
  const glyph = resolveHabitIconGlyph(icon);

  const innerBg = isRestDay ? palette.surfaceSubtle : done ? color : `${color}26`;
  const glyphColor = isRestDay
    ? palette.inkMuted
    : done
      ? resolveOnAccentFg(color)
      : resolveAccessibleAccentText(color, palette.surface, palette.ink, 3);
  const trackColor = palette.isDark ? 'rgba(245, 240, 230, 0.14)' : 'rgba(28, 26, 36, 0.1)';

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {!isRestDay && clamped > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        ) : null}
      </Svg>

      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: 999,
          backgroundColor: innerBg,
          borderWidth: 1,
          borderColor: isRestDay ? palette.border : `${color}55`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={glyph} size={Math.round(innerSize * 0.5)} color={glyphColor} />
      </View>
    </View>
  );
}
