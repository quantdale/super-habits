import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { MetricTrio } from '@/core/ui/layout/MetricTrio';
import { PillChip } from '@/core/ui/PillChip';
import { Button } from '@/core/ui/Button';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { fonts, radius, spacing } from '@/core/theme/designTokens';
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
    <View style={styles.rail}>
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
        style={[
          styles.panel,
          {
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.border,
          },
        ]}
      >
        <View style={styles.panelHeader}>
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
          <View style={styles.matrixBody}>
            {/* Weekday column headers */}
            <View style={styles.matrixRow}>
              <View style={styles.matrixLabelCol} />
              <View style={styles.matrixCellsRow}>
                {stripDays.map((day) => {
                  const isToday = day.dateKey === todayKey;
                  return (
                    <View key={day.dateKey} style={styles.matrixHeaderCell}>
                      <Text
                        variant="caption"
                        style={{
                          color: isToday ? sectionAccents.habits.text : tokens.textMuted,
                          fontFamily: isToday ? fonts.bold : fonts.medium,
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
                  style={styles.matrixRow}
                >
                  <View style={styles.matrixLabelCol}>
                    <Text
                      variant="caption"
                      numberOfLines={1}
                      style={{ color: tokens.text, fontFamily: fonts.semibold }}
                    >
                      {habit.name}
                    </Text>
                  </View>
                  <View style={styles.matrixCellsRow}>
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
                          style={[
                            styles.matrixCell,
                            {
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
                            },
                          ]}
                        >
                          {done ? (
                            <MaterialIcons name="check" size={13} color={MODULE_TILES.habits.ink} />
                          ) : partial ? (
                            <View
                              style={[
                                styles.partialDot,
                                { backgroundColor: sectionAccents.habits.text },
                              ]}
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
              <Text variant="caption" tone="muted" style={styles.moreCaption}>
                +{hiddenMatrixCount} more in 52-week trends
              </Text>
            ) : null}
          </View>
        )}
      </View>

      {/* Quick Time-of-Day Filter Card */}
      <View
        style={[
          styles.panel,
          {
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.border,
          },
        ]}
      >
        <View style={styles.panelHeader}>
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
        <View style={styles.chipWrap}>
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
          style={[
            styles.panel,
            {
              backgroundColor: tokens.surfaceElevated,
              borderColor: tokens.border,
            },
          ]}
        >
          <View style={styles.panelHeader}>
            <Text variant="titleMd" style={{ color: tokens.text }}>
              Habit details
            </Text>
            <Button label="Trends" variant="ghost" size="sm" onPress={onOpenTrends} />
          </View>

          <View style={styles.detailsList}>
            {visibleDetailsHabits.map((habit, index) => {
              const palette = resolveHabitTilePalette(habit, index);
              return (
                <View
                  key={habit.id}
                  style={[
                    styles.detailRow,
                    index > 0 ? { borderTopWidth: 1, borderTopColor: tokens.border } : null,
                  ]}
                >
                  <View
                    style={[styles.detailIconBadge, { backgroundColor: palette.tile }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    <MaterialIcons name={habit.icon} size={18} color={palette.ink} />
                  </View>
                  <View style={styles.detailMeta}>
                    <Text
                      variant="bodyMd"
                      numberOfLines={1}
                      style={{ color: tokens.text, fontFamily: fonts.bold }}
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
                    style={({ pressed }) => [
                      styles.editButton,
                      {
                        backgroundColor: tokens.surfaceSunken,
                        borderColor: tokens.border,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Text variant="caption" style={{ color: tokens.text, fontFamily: fonts.bold }}>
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

const styles = StyleSheet.create({
  rail: {
    gap: spacing.md,
    width: '100%',
  },
  panel: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  matrixBody: {
    gap: 8,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  matrixLabelCol: {
    flex: 1,
    minWidth: 0,
  },
  matrixCellsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  matrixHeaderCell: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matrixCell: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partialDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
  },
  moreCaption: {
    marginTop: 2,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detailsList: {
    gap: 0,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  detailIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  detailMeta: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
