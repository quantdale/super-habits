import { MaterialIcons } from '@expo/vector-icons';
import { useWindowDimensions, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import { spacing } from '@/core/theme/designTokens';
import { TodayHeroSculpture } from '@/core/ui/artwork';
import { Text } from '@/core/ui/Text';

export type TodayMomentumHeroProps = {
  xpToday: number;
  completedActions: number;
  totalActions: number;
  streakDays: number;
};

/**
 * Momentum Mosaic Today hero card:
 * Warm butter (#FFE096) surface with high-contrast dark ink (#302B22),
 * daily XP & completion progress bar, streak readout, and dimensional sculpture.
 */
export function TodayMomentumHero({
  xpToday,
  completedActions,
  totalActions,
  streakDays,
}: TodayMomentumHeroProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 480;
  const tile = MODULE_TILES.today;

  const pct =
    totalActions > 0
      ? Math.min(100, Math.max(0, Math.round((completedActions / totalActions) * 100)))
      : 0;
  const actionsCopy =
    totalActions > 0
      ? `${completedActions} of ${totalActions} actions complete`
      : 'Ready to build momentum today';
  const streakCopy = streakDays > 0 ? `${streakDays}-day streak` : 'Start your streak';

  return (
    <View
      className="flex-row items-center justify-between gap-3 overflow-hidden rounded-[22px]"
      style={{
        backgroundColor: tile.tile,
        padding: isCompact ? spacing.lg : 22,
      }}
      accessible
      accessibilityLabel={`Today's momentum: plus ${xpToday} XP. ${actionsCopy}. ${streakCopy}, ${pct} percent done.`}
    >
      <View className="flex-1 min-w-0 gap-1.5">
        <View className="flex-row items-center gap-1">
          <MaterialIcons name="bolt" size={14} color={tile.onTileFill} />
          <Text
            variant="caption"
            className="font-extrabold opacity-[0.78]"
            style={{ color: tile.ink, fontSize: 11, letterSpacing: 0.9 }}
            numberOfLines={1}
          >
            TODAY&apos;S MOMENTUM
          </Text>
        </View>

        <View className="flex-row items-baseline gap-1.5 mt-0.5">
          <Text
            variant="titleLg"
            className="font-black tabular-nums"
            style={{
              color: tile.ink,
              fontSize: isCompact ? 30 : 36,
              lineHeight: isCompact ? 34 : 40,
            }}
          >
            +{xpToday}
          </Text>
          <Text
            variant="titleMd"
            className="text-base font-extrabold opacity-[0.72]"
            style={{ color: tile.ink }}
          >
            XP
          </Text>
        </View>

        <Text
          variant="bodyMd"
          className="font-semibold opacity-85"
          style={{ color: tile.ink }}
          numberOfLines={1}
        >
          {actionsCopy}
        </Text>

        <View
          className="h-[7px] w-full max-w-[320px] rounded-full overflow-hidden mt-1.5"
          style={{ backgroundColor: tile.onTileTrack }}
        >
          <View
            className="h-full rounded-full"
            style={{
              backgroundColor: tile.onTileFill,
              width: `${pct}%`,
            }}
          />
        </View>

        <View className="flex-row items-center gap-[5px] mt-1">
          <MaterialIcons name="local-fire-department" size={14} color={tile.onTileFill} />
          <Text
            variant="caption"
            className="font-bold opacity-[0.82] tabular-nums"
            style={{ color: tile.ink }}
          >
            {streakCopy}
          </Text>
          <Text variant="caption" className="font-bold opacity-50" style={{ color: tile.ink }}>
            ·
          </Text>
          <Text
            variant="caption"
            className="font-bold opacity-[0.82] tabular-nums"
            style={{ color: tile.ink }}
          >
            {pct}% done
          </Text>
        </View>
      </View>

      <View className="shrink-0 items-center justify-center">
        <TodayHeroSculpture size={isCompact ? 98 : 132} />
      </View>
    </View>
  );
}
