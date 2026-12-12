import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import { radius, spacing } from '@/core/theme/designTokens';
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
      style={[
        styles.card,
        {
          backgroundColor: tile.tile,
          padding: isCompact ? spacing.lg : 22,
        },
      ]}
      accessible
      accessibilityLabel={`Today's momentum: plus ${xpToday} XP. ${actionsCopy}. ${streakCopy}, ${pct} percent done.`}
    >
      <View style={styles.leftColumn}>
        <View style={styles.kickerRow}>
          <MaterialIcons name="bolt" size={14} color={tile.onTileFill} />
          <Text
            variant="caption"
            style={[styles.kickerText, { color: tile.ink }]}
            numberOfLines={1}
          >
            TODAY&apos;S MOMENTUM
          </Text>
        </View>

        <View style={styles.xpRow}>
          <Text
            variant="titleLg"
            style={[
              styles.xpValue,
              { color: tile.ink, fontSize: isCompact ? 30 : 36, lineHeight: isCompact ? 34 : 40 },
            ]}
          >
            +{xpToday}
          </Text>
          <Text variant="titleMd" style={[styles.xpUnit, { color: tile.ink }]}>
            XP
          </Text>
        </View>

        <Text variant="bodyMd" style={[styles.actionsCopy, { color: tile.ink }]} numberOfLines={1}>
          {actionsCopy}
        </Text>

        <View style={[styles.progressTrack, { backgroundColor: tile.onTileTrack }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: tile.onTileFill,
                width: `${pct}%`,
              },
            ]}
          />
        </View>

        <View style={styles.metaRow}>
          <MaterialIcons name="local-fire-department" size={14} color={tile.onTileFill} />
          <Text variant="caption" style={[styles.metaText, { color: tile.ink }]}>
            {streakCopy}
          </Text>
          <Text variant="caption" style={[styles.metaDot, { color: tile.ink }]}>
            ·
          </Text>
          <Text variant="caption" style={[styles.metaText, { color: tile.ink }]}>
            {pct}% done
          </Text>
        </View>
      </View>

      <View style={styles.artColumn}>
        <TodayHeroSculpture size={isCompact ? 98 : 132} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    overflow: 'hidden',
  },
  leftColumn: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kickerText: {
    fontWeight: '800',
    letterSpacing: 0.9,
    opacity: 0.78,
    fontSize: 11,
  },
  xpRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  xpValue: {
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  xpUnit: {
    fontWeight: '800',
    opacity: 0.72,
    fontSize: 16,
  },
  actionsCopy: {
    fontWeight: '600',
    opacity: 0.85,
  },
  progressTrack: {
    height: 7,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: 6,
    width: '100%',
    maxWidth: 320,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  metaText: {
    fontWeight: '700',
    opacity: 0.82,
    fontVariant: ['tabular-nums'],
  },
  metaDot: {
    fontWeight: '700',
    opacity: 0.5,
  },
  artColumn: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
