import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { MODULE_TILES, type ModuleTilePalette } from '@/constants/sectionColors';
import type { Habit } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { HabitObjectArt, type HabitObjectKind } from '@/core/ui/artwork';
import { Text } from '@/core/ui/Text';

import type { TodayChecklistHabit } from './TodayChecklistCard';

export type TodayHabitsGridProps = {
  habits: TodayChecklistHabit[];
  completedCount: number;
  scheduledCount: number;
  onIncrementHabit: (habit: Habit) => void;
  onOpenHabit: (habitId: string) => void;
  onOpenHabits: () => void;
};

const HABIT_TILE_PALETTES: readonly ModuleTilePalette[] = [
  MODULE_TILES.habits,
  MODULE_TILES.todos,
  MODULE_TILES.workout,
  MODULE_TILES.focus,
  MODULE_TILES.nutrition,
  MODULE_TILES.today,
];

const SEGMENT_COUNT = 5;

function resolveHabitArtKind(habit: Habit, index: number): HabitObjectKind {
  const lower = habit.name.toLowerCase();
  if (
    habit.icon === 'menu-book' ||
    lower.includes('read') ||
    lower.includes('book') ||
    lower.includes('study')
  ) {
    return 'book';
  }
  if (
    habit.icon === 'local-drink' ||
    habit.icon === 'water-drop' ||
    lower.includes('water') ||
    lower.includes('hydrat')
  ) {
    return 'water';
  }
  if (
    lower.includes('creatine') ||
    lower.includes('vitamin') ||
    lower.includes('med') ||
    lower.includes('pill') ||
    lower.includes('supplement')
  ) {
    return 'pill';
  }
  if (
    habit.icon === 'fitness-center' ||
    lower.includes('gym') ||
    lower.includes('workout') ||
    lower.includes('lift') ||
    lower.includes('run')
  ) {
    return 'dumbbell';
  }
  if (
    habit.icon === 'wb-sunny' ||
    lower.includes('sun') ||
    lower.includes('morning') ||
    lower.includes('wake')
  ) {
    return 'sun';
  }
  if (
    habit.icon === 'spa' ||
    habit.icon === 'self-improvement' ||
    lower.includes('meditat') ||
    lower.includes('walk') ||
    lower.includes('stretch')
  ) {
    return 'leaf';
  }
  if (habit.icon === 'psychology' || lower.includes('focus') || lower.includes('code')) {
    return 'bolt';
  }
  if (habit.icon === 'favorite') {
    return 'flame';
  }
  const fallback: readonly HabitObjectKind[] = ['book', 'water', 'pill', 'leaf', 'bolt', 'sun'];
  return fallback[index % fallback.length];
}

/**
 * Illustrated Momentum Mosaic habit tile grid on the Today screen.
 */
export function TodayHabitsGrid({
  habits,
  completedCount,
  scheduledCount,
  onIncrementHabit,
  onOpenHabit,
  onOpenHabits,
}: TodayHabitsGridProps) {
  const { width } = useWindowDimensions();
  const { tokens } = useAppTheme();
  const visibleHabits = habits.slice(0, 6);
  const isThreeCol = width >= 540;
  const counterLabel = scheduledCount > 0 ? `${completedCount}/${scheduledCount} done` : 'View all';

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text variant="titleMd" style={{ color: tokens.text, fontWeight: '800' }}>
          Habits
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Habits"
          onPress={onOpenHabits}
          hitSlop={8}
          style={({ pressed }) => [styles.headerLink, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text variant="caption" tone="muted" style={styles.headerLinkText}>
            {counterLabel}
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={tokens.textMuted} />
        </Pressable>
      </View>

      {visibleHabits.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: tokens.surface, borderColor: tokens.border },
          ]}
        >
          <Text variant="bodyMd" tone="muted" style={{ flex: 1 }}>
            No habits scheduled for today.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add habit in Habits"
            onPress={onOpenHabits}
            style={({ pressed }) => [
              styles.emptyCta,
              {
                backgroundColor: MODULE_TILES.habits.tile,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <MaterialIcons name="add" size={15} color={MODULE_TILES.habits.ink} />
            <Text variant="caption" style={{ color: MODULE_TILES.habits.ink, fontWeight: '800' }}>
              Add habit
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.grid}>
          {visibleHabits.map((item, index) => {
            const palette = HABIT_TILE_PALETTES[index % HABIT_TILE_PALETTES.length];
            const artKind = resolveHabitArtKind(item.habit, index);
            const ratio = item.target > 0 ? Math.min(1, item.count / item.target) : 0;
            const filledSegments = Math.round(ratio * SEGMENT_COUNT);
            const unitSuffix = item.habit.unit ? ` ${item.habit.unit}` : '';
            const countCopy = `${item.count} / ${item.target}${unitSuffix}`;

            return (
              <Pressable
                key={item.habit.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.habit.name}, ${countCopy}`}
                onPress={() => onOpenHabit(item.habit.id)}
                style={({ pressed }) => [
                  styles.tile,
                  {
                    backgroundColor: palette.tile,
                    flexBasis: isThreeCol ? '30%' : '47%',
                    opacity: pressed ? 0.94 : 1,
                  },
                ]}
              >
                <View style={styles.tileTopRow}>
                  <HabitObjectArt kind={artKind} size={34} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      item.completed
                        ? `${item.habit.name} completed, log another`
                        : `Log progress for ${item.habit.name}`
                    }
                    onPress={(event) => {
                      event.stopPropagation();
                      onIncrementHabit(item.habit);
                    }}
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.actionButton,
                      item.completed
                        ? { backgroundColor: palette.onTileFill }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.72)' },
                      { opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <MaterialIcons
                      name={item.completed ? 'check' : 'add'}
                      size={18}
                      color={item.completed ? '#FFFFFF' : palette.ink}
                    />
                  </Pressable>
                </View>

                <View style={styles.tileTextBlock}>
                  <Text
                    variant="label"
                    numberOfLines={2}
                    style={[styles.tileTitle, { color: palette.ink }]}
                  >
                    {item.habit.name}
                  </Text>
                  <Text
                    variant="caption"
                    numberOfLines={1}
                    style={[styles.tileMeta, { color: palette.ink }]}
                  >
                    {countCopy}
                  </Text>
                </View>

                <View style={styles.segmentRow}>
                  {Array.from({ length: SEGMENT_COUNT }).map((_, segIdx) => (
                    <View
                      key={segIdx}
                      style={[
                        styles.segment,
                        {
                          backgroundColor:
                            segIdx < filledSegments ? palette.onTileFill : palette.onTileTrack,
                        },
                      ]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  headerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  headerLinkText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  tile: {
    flexGrow: 1,
    minWidth: 140,
    borderRadius: radius.lg,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 132,
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTextBlock: {
    gap: 2,
  },
  tileTitle: {
    fontWeight: '800',
    fontSize: 14,
    lineHeight: 18,
  },
  tileMeta: {
    fontWeight: '600',
    opacity: 0.72,
    fontVariant: ['tabular-nums'],
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radius.full,
  },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
});
