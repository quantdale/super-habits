import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { MODULE_TILES, type ModuleTilePalette } from '@/constants/sectionColors';
import type { Habit } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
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
    <View className="gap-2.5">
      <View className="flex-row items-center justify-between px-0.5">
        <Text variant="titleMd" className="font-extrabold" style={{ color: tokens.text }}>
          Habits
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Habits"
          onPress={onOpenHabits}
          hitSlop={8}
          className="flex-row items-center gap-0.5 py-0.5"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Text variant="caption" tone="muted" className="font-bold tabular-nums">
            {counterLabel}
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={tokens.textMuted} />
        </Pressable>
      </View>

      {visibleHabits.length === 0 ? (
        <View
          className="rounded-[20px] border px-[18px] py-4 flex-row items-center justify-between gap-3"
          style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
        >
          <Text variant="bodyMd" tone="muted" className="flex-1">
            No habits scheduled for today.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add habit in Habits"
            onPress={onOpenHabits}
            className="flex-row items-center gap-1 px-3 py-[7px] rounded-full"
            style={({ pressed }) => ({
              backgroundColor: MODULE_TILES.habits.tile,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <MaterialIcons name="add" size={15} color={MODULE_TILES.habits.ink} />
            <Text
              variant="caption"
              className="font-extrabold"
              style={{ color: MODULE_TILES.habits.ink }}
            >
              Add habit
            </Text>
          </Pressable>
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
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
                className="grow min-w-[140px] min-h-[132px] rounded-[20px] p-3.5 justify-between gap-2.5"
                style={({ pressed }) => ({
                  backgroundColor: palette.tile,
                  flexBasis: isThreeCol ? '30%' : '47%',
                  opacity: pressed ? 0.94 : 1,
                })}
              >
                <View className="flex-row items-start justify-between gap-2">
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
                    className="w-8 h-8 rounded-[10px] items-center justify-center"
                    style={({ pressed }) => ({
                      backgroundColor: item.completed
                        ? palette.onTileFill
                        : 'rgba(255, 255, 255, 0.72)',
                      opacity: pressed ? 0.8 : 1,
                    })}
                  >
                    <MaterialIcons
                      name={item.completed ? 'check' : 'add'}
                      size={18}
                      color={item.completed ? '#FFFFFF' : palette.ink}
                    />
                  </Pressable>
                </View>

                <View className="gap-0.5">
                  <Text
                    variant="label"
                    numberOfLines={2}
                    className="text-sm leading-[18px] font-extrabold"
                    style={{ color: palette.ink }}
                  >
                    {item.habit.name}
                  </Text>
                  <Text
                    variant="caption"
                    numberOfLines={1}
                    className="font-semibold opacity-[0.72] tabular-nums"
                    style={{ color: palette.ink }}
                  >
                    {countCopy}
                  </Text>
                </View>

                <View className="flex-row items-center gap-1">
                  {Array.from({ length: SEGMENT_COUNT }).map((_, segIdx) => (
                    <View
                      key={segIdx}
                      className="flex-1 h-1 rounded-full"
                      style={{
                        backgroundColor:
                          segIdx < filledSegments ? palette.onTileFill : palette.onTileTrack,
                      }}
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
