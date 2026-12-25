import React from 'react';
import type { HabitIcon } from '@/core/db/types';
import { useWorldTheme } from '@/reboot/theme';
import { IconTile } from '@/reboot/components/TactileKit';
import { resolveHabitIconGlyph } from '@/reboot/components/habits/habitVisuals';

/** A habit's icon on a tint of its own colour, grey on a rest day. */
export function HabitTile({
  icon,
  color,
  resting,
  size = 46,
}: {
  icon: HabitIcon;
  color: string;
  resting?: boolean;
  size?: number;
}) {
  const { palette } = useWorldTheme();
  return (
    <IconTile
      icon={resolveHabitIconGlyph(icon)}
      color={resting ? palette.inkMuted : color}
      size={size}
    />
  );
}
