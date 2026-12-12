import React from 'react';
import { Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { MetricTrio } from '@/core/ui/layout/MetricTrio';
import { PillChip } from '@/core/ui/PillChip';
import { Button } from '@/core/ui/Button';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import {
  getHabitTargetForDate,
  habitCreationDateKey,
  isHabitActionableOn,
  type HabitRule,
} from './habits.domain';
import type { HabitDayStripDay } from './HabitDayStrip';
import type { Habit, HabitCategory } from './types';
import { formatHabitTargetSummary, resolveHabitTilePalette } from './habitTile.visual';

export type HabitTimeFilter = 'all' | HabitCategory;

const TIME_FILTER_OPTIONS: readonly { key: HabitTimeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
  { key: 'anytime', label: 'Anytime' },
];

type Props = {
  activeHabits: readonly Habit[];
  displayedHabits: readonly Habit[];
  stripDays: readonly HabitDayStripDay[];
  ruleHistoryById: ReadonlyMap<string, HabitRule[]>;
  countsByHabitDate: Readonly<Record<string, Readonly<Record<string, number>>>>;
  todayKey: string;
  selectedCompletedCount: number;
  selectedScheduledCount: number;
  overallStreak: number;
  timeFilter: HabitTimeFilter;
  onChangeTimeFilter: (next: HabitTimeFilter) => void;
  onEditHabit: (habit: Habit) => void;
  onOpenDetail: (habit: Habit) => void;
  onOpenTrends: () => void;
};

function computeWeekRate(stripDays: readonly HabitDayStripDay[]): number {
  let scheduled = 0;
  let completed = 0;
  for (const day of stripDays) {
    scheduled += day.scheduledCount;
    completed += day.completedCount;
  }
  if (scheduled <= 0) return 0;
  return Math.round((completed / scheduled) * 100);
}

function HabitsAsideRailInner({
  activeHabits,
  displayedHabits,
  stripDays,
  ruleHistoryById,
  countsByHabitDate,
  todayKey,
  selectedCompletedCount,
  selectedScheduledCount,
  overallStreak,
  timeFilter,
  onChangeTimeFilter,
  onEditHabit,
  onOpenDetail,
  onOpenTrends,
}: Props) {
  const { tokens, sectionAccents } = useAppTheme();
  const weekRatePct = computeWeekRate(stripDays);
  const visibleMatrixHabits = activeHabits.slice(0, 6);
  const hiddenMatrixCount = Math.max(0, activeHabits.length - visibleMatrixHabits.length);
  const visibleDetailsHabits = displayedHabits.slice(0, 6);

  return (
    <View className="w-full gap-3">
      {/* Daily Summary MetricTrio */}
      <MetricTrio
        items={[
          {
            id: 'done',
            value:
              selectedScheduledCount > 0
                ? `${selectedCompletedCount}/${selectedScheduledCount}`
                : '0/0',
            label: 'Done',
            valueColor: sectionAccents.habits.text,
          },
          {
            id: 'streak',
            value: `${overallStreak}d`,
            label: 'Best streak',
          },
          {
            id: 'week',
            value: `${weekRatePct}%`,
            label: '7-day rate',
          },
        ]}
      />

      {/* Weekly Consistency Matrix Card */}
      <View
        className="gap-3 rounded-[18px] border p-4"
        style={{
          backgroundColor: tokens.surfaceElevated,
          borderColor: tokens.border,
        }}
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="titleMd" style={{ color: tokens.text }}>
            Consistency
          </Text>
          <Text variant="caption" tone="muted">
            Last 7 days
          </Text>
        </View>

        {visibleMatrixHabits.length === 0 ? (
          <Text variant="caption" tone="muted">
            Add an active habit to track your 7-day consistency grid.
          </Text>
        ) : (
          <View className="gap-2">
            {/* Weekday column headers */}
            <View className="flex-row items-center gap-2">
              <View className="min-w-0 flex-1" />
              <View className="shrink-0 flex-row items-center gap-[5px]">
                {stripDays.map((day) => {
                  const isToday = day.dateKey === todayKey;
                  return (
                    <View key={day.dateKey} className="w-6 items-center justify-center">
                      <Text
                        variant="caption"
                        className={isToday ? 'font-bold' : 'font-medium'}
                        style={{
                          color: isToday ? sectionAccents.habits.text : tokens.textMuted,
                        }}
                      >
                        {day.weekdayLabel}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Per-habit 7-day rows */}
            {visibleMatrixHabits.map((habit) => {
              const history = ruleHistoryById.get(habit.id);
              const creationKey = habitCreationDateKey(habit.created_at);
              return (
                <Pressable
                  key={habit.id}
                  onPress={() => onOpenDetail(habit)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${habit.name} details`}
                  className="flex-row items-center gap-2"
                >
                  <View className="min-w-0 flex-1">
                    <Text
                      variant="caption"
                      numberOfLines={1}
                      className="font-semibold"
                      style={{ color: tokens.text }}
                    >
                      {habit.name}
                    </Text>
                  </View>
                  <View className="shrink-0 flex-row items-center gap-[5px]">
                    {stripDays.map((day) => {
                      const isToday = day.dateKey === todayKey;
                      const actionable = isHabitActionableOn(
                        history,
                        day.dateKey,
                        habit.target_per_day,
                        creationKey,
                        habit.lifecycle_history,
                      );
                      const target = actionable
                        ? getHabitTargetForDate(
                            history,
                            day.dateKey,
                            habit.target_per_day,
                            creationKey,
                          )
                        : habit.target_per_day;
                      const count = countsByHabitDate[habit.id]?.[day.dateKey] ?? 0;
                      const done = actionable && target > 0 && count >= target;
                      const partial = actionable && !done && count > 0;

                      return (
                        <View
                          key={day.dateKey}
                          className="h-6 w-6 items-center justify-center rounded-[7px]"
                          style={{
                            backgroundColor: done
                              ? MODULE_TILES.habits.tile
                              : partial
                                ? sectionAccents.habits.tint
                                : tokens.surfaceSunken,
                            borderColor: done
                              ? MODULE_TILES.habits.onTileFill
                              : isToday
                                ? sectionAccents.habits.text
                                : tokens.border,
                            borderWidth: isToday && !done ? 1.5 : 1,
                            opacity: actionable ? 1 : 0.45,
                          }}
                        >
                          {done ? (
                            <MaterialIcons name="check" size={13} color={MODULE_TILES.habits.ink} />
                          ) : partial ? (
                            <View
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: sectionAccents.habits.text }}
                            />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </Pressable>
              );
            })}

            {hiddenMatrixCount > 0 ? (
              <Text variant="caption" tone="muted" className="mt-0.5">
                +{hiddenMatrixCount} more in 52-week trends
              </Text>
            ) : null}
          </View>
        )}
      </View>

      {/* Quick Time-of-Day Filter Card */}
      <View
        className="gap-3 rounded-[18px] border p-4"
        style={{
          backgroundColor: tokens.surfaceElevated,
          borderColor: tokens.border,
        }}
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="titleMd" style={{ color: tokens.text }}>
            Routine window
          </Text>
          {timeFilter !== 'all' ? (
            <Pressable
              onPress={() => onChangeTimeFilter('all')}
              accessibilityRole="button"
              accessibilityLabel="Clear time of day filter"
            >
              <Text variant="caption" style={{ color: sectionAccents.habits.text }}>
                Reset
              </Text>
            </Pressable>
          ) : null}
        </View>
        <View className="flex-row flex-wrap">
          {TIME_FILTER_OPTIONS.map((option) => (
            <PillChip
              key={option.key}
              label={option.label}
              active={timeFilter === option.key}
              color={SECTION_COLORS.habits}
              accessibilityLabel={`Filter by ${option.label} routine`}
              onPress={() => onChangeTimeFilter(option.key)}
            />
          ))}
        </View>
      </View>

      {/* Habit Details Quick-Edit Card */}
      {visibleDetailsHabits.length > 0 ? (
        <View
          className="gap-3 rounded-[18px] border p-4"
          style={{
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.border,
          }}
        >
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="titleMd" style={{ color: tokens.text }}>
              Habit details
            </Text>
            <Button label="Trends" variant="ghost" size="sm" onPress={onOpenTrends} />
          </View>

          <View className="gap-0">
            {visibleDetailsHabits.map((habit, index) => {
              const palette = resolveHabitTilePalette(habit, index);
              return (
                <View
                  key={habit.id}
                  className={
                    index > 0
                      ? 'flex-row items-center gap-2.5 border-t py-2.5'
                      : 'flex-row items-center gap-2.5 py-2.5'
                  }
                  style={index > 0 ? { borderTopColor: tokens.border } : undefined}
                >
                  <View
                    className="h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px]"
                    style={{ backgroundColor: palette.tile }}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    <MaterialIcons name={habit.icon} size={18} color={palette.ink} />
                  </View>
                  <View className="min-w-0 flex-1 gap-[1px]">
                    <Text
                      variant="bodyMd"
                      numberOfLines={1}
                      className="font-bold"
                      style={{ color: tokens.text }}
                    >
                      {habit.name}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {formatHabitTargetSummary(habit.target_per_day, habit.unit)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onEditHabit(habit)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${habit.name}`}
                    className="min-h-8 items-center justify-center rounded-[9px] border px-3 py-1.5"
                    style={({ pressed }) => ({
                      backgroundColor: tokens.surfaceSunken,
                      borderColor: tokens.border,
                      opacity: pressed ? 0.78 : 1,
                    })}
                  >
                    <Text variant="caption" className="font-bold" style={{ color: tokens.text }}>
                      Edit
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export const HabitsAsideRail = React.memo(HabitsAsideRailInner);
