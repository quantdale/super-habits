import { MaterialIcons } from '@expo/vector-icons';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { MomentumMedal } from '@/core/ui/artwork';
import { Text } from '@/core/ui/Text';
import type { LevelProgress, StreakDay } from '@/features/gamification/gamification.types';
import { buildDateRangeOldestFirst } from '@/lib/time';

import type { CaloriesSummary, WorkoutSummary } from './overview.domain';

export type MacroProgress = {
  protein: number;
  carbs: number;
  fats: number;
  proteinGoal: number;
  carbsGoal: number;
  fatsGoal: number;
};

export type TodayActivityOrderItem = 'focus' | 'workout' | 'calories' | 'progress';

const DEFAULT_ACTIVITY_ORDER: readonly TodayActivityOrderItem[] = [
  'focus',
  'workout',
  'calories',
  'progress',
];

export type TodayActivitiesRailProps = {
  activityOrder?: TodayActivityOrderItem[];
  showFocus: boolean;
  showWorkout: boolean;
  showNutrition: boolean;
  showProgress: boolean;
  focusMinutesToday: number;
  focusSessionsToday: number;
  focusMinutesWeek: number;
  focusTimerActive: boolean;
  focusTimerPaused: boolean;
  workout: WorkoutSummary;
  calories: CaloriesSummary;
  macros: MacroProgress;
  level: LevelProgress | null;
  week: StreakDay[];
  todayKey: string;
  onOpenFocus: () => void;
  onOpenWorkout: () => void;
  onOpenNutrition: () => void;
  onOpenMomentum: () => void;
};

function dayInitialFromDateKey(dateKey: string): string {
  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '·';
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return labels[parsed.getDay()] ?? '·';
}

function clampPct(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / goal) * 100)));
}

function resolveWorkoutCopy(workout: WorkoutSummary): { headline: string; subtitle: string } {
  const weekPart = `${workout.sessionsThisWeek} this week`;
  switch (workout.todayState) {
    case 'resumable':
      return {
        headline: workout.plannedWorkoutName ?? 'Workout in progress',
        subtitle: 'Session active · Resume',
      };
    case 'completed':
      return {
        headline: workout.plannedWorkoutName ?? workout.lastWorkoutName ?? 'Workout done',
        subtitle: `${weekPart} · View log`,
      };
    case 'planned':
      return {
        headline: workout.plannedWorkoutName ?? 'Planned workout',
        subtitle: 'Scheduled today · Start',
      };
    case 'rest':
      return {
        headline: 'Rest day',
        subtitle: `${weekPart} · View plan`,
      };
    default:
      return {
        headline: workout.lastWorkoutName ?? 'Ready to train',
        subtitle: `${weekPart} · Start`,
      };
  }
}

/**
 * Momentum Mosaic right secondary column on Today:
 * - Your Activities: colored shortcut tiles for Focus, Workout, and Nutrition (with P/C/F bars)
 * - Momentum Level card with MomentumMedal
 * - 7-Day Consistency Strip from real activity data
 */
export function TodayActivitiesRail({
  activityOrder,
  showFocus,
  showWorkout,
  showNutrition,
  showProgress,
  focusMinutesToday,
  focusSessionsToday,
  focusMinutesWeek,
  focusTimerActive,
  focusTimerPaused,
  workout,
  calories,
  macros,
  level,
  week,
  todayKey,
  onOpenFocus,
  onOpenWorkout,
  onOpenNutrition,
  onOpenMomentum,
}: TodayActivitiesRailProps) {
  const { tokens } = useAppTheme();
  const workoutCopy = resolveWorkoutCopy(workout);

  const focusHeadline =
    focusMinutesToday > 0
      ? `${focusMinutesToday} min`
      : focusMinutesWeek > 0
        ? `${focusMinutesWeek} min`
        : '0 min';
  const focusSubtitle = focusTimerActive
    ? focusTimerPaused
      ? 'Session paused · Resume'
      : 'Session running · Resume'
    : focusMinutesToday > 0
      ? `${focusSessionsToday} ${focusSessionsToday === 1 ? 'session' : 'sessions'} · Start`
      : focusMinutesWeek > 0
        ? 'This week · Start'
        : 'Start a session';

  const effectiveWeek: StreakDay[] =
    week.length === 7
      ? week
      : buildDateRangeOldestFirst(7).map((dateKey) => ({
          dateKey,
          active: false,
          frozen: false,
        }));

  const currentLevel = level?.level ?? 1;
  const levelTitle = level?.title ?? 'Starter';
  const xpInto = level?.xpIntoLevel ?? 0;
  const xpNext = level?.xpForNextLevel ?? 50;

  const isItemVisible = (item: TodayActivityOrderItem): boolean => {
    switch (item) {
      case 'focus':
        return showFocus;
      case 'workout':
        return showWorkout;
      case 'calories':
        return showNutrition;
      case 'progress':
        return showProgress;
    }
  };

  const orderedItems: TodayActivityOrderItem[] = [];
  const seen = new Set<TodayActivityOrderItem>();
  for (const item of activityOrder ?? DEFAULT_ACTIVITY_ORDER) {
    if (seen.has(item)) continue;
    seen.add(item);
    if (isItemVisible(item)) {
      orderedItems.push(item);
    }
  }

  type RailBlock =
    | { kind: 'activities'; items: ('focus' | 'workout' | 'calories')[]; showHeader: boolean }
    | { kind: 'progress' };

  const blocks: RailBlock[] = [];
  let emittedActivitiesHeader = false;
  for (const item of orderedItems) {
    if (item === 'progress') {
      blocks.push({ kind: 'progress' });
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.kind === 'activities') {
      last.items.push(item);
    } else {
      blocks.push({
        kind: 'activities',
        items: [item],
        showHeader: !emittedActivitiesHeader,
      });
      emittedActivitiesHeader = true;
    }
  }

  const renderActivityCard = (cardId: 'focus' | 'workout' | 'calories') => {
    if (cardId === 'focus') {
      return (
        <Pressable
          key="focus"
          accessibilityRole="button"
          accessibilityLabel={`Open Focus. ${focusHeadline}. ${focusSubtitle}`}
          onPress={onOpenFocus}
          className="rounded-[20px] px-4 py-3.5 overflow-hidden relative"
          style={({ pressed }) => ({
            backgroundColor: MODULE_TILES.focus.tile,
            opacity: pressed ? 0.92 : 1,
          })}
        >
          <View className="gap-1 z-[1]">
            <View className="flex-row items-center justify-between mb-0.5">
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons name="timer" size={15} color={MODULE_TILES.focus.ink} />
                <Text
                  variant="caption"
                  className="text-xs font-bold"
                  style={{ color: MODULE_TILES.focus.ink }}
                >
                  Focus
                </Text>
              </View>
              <MaterialIcons name="north-east" size={16} color={MODULE_TILES.focus.ink} />
            </View>

            <Text
              variant="titleMd"
              className="font-black tabular-nums"
              style={{ color: MODULE_TILES.focus.ink }}
              numberOfLines={1}
            >
              {focusHeadline}
            </Text>
            <Text
              variant="caption"
              className="font-semibold opacity-[0.76]"
              style={{ color: MODULE_TILES.focus.ink }}
              numberOfLines={1}
            >
              {focusSubtitle}
            </Text>
          </View>

          <View className="absolute right-3 -bottom-1.5" pointerEvents="none">
            <MaterialIcons
              name="schedule"
              size={62}
              color={MODULE_TILES.focus.onTileFill}
              style={{ opacity: 0.16 }}
            />
          </View>
        </Pressable>
      );
    }

    if (cardId === 'workout') {
      return (
        <Pressable
          key="workout"
          accessibilityRole="button"
          accessibilityLabel={`Open Workout. ${workoutCopy.headline}. ${workoutCopy.subtitle}`}
          onPress={onOpenWorkout}
          className="rounded-[20px] px-4 py-3.5 overflow-hidden relative"
          style={({ pressed }) => ({
            backgroundColor: MODULE_TILES.workout.tile,
            opacity: pressed ? 0.92 : 1,
          })}
        >
          <View className="gap-1 z-[1]">
            <View className="flex-row items-center justify-between mb-0.5">
              <View className="flex-row items-center gap-1.5">
                <MaterialIcons name="fitness-center" size={15} color={MODULE_TILES.workout.ink} />
                <Text
                  variant="caption"
                  className="text-xs font-bold"
                  style={{ color: MODULE_TILES.workout.ink }}
                >
                  Workout
                </Text>
              </View>
              <MaterialIcons name="north-east" size={16} color={MODULE_TILES.workout.ink} />
            </View>

            <Text
              variant="titleMd"
              className="font-black tabular-nums"
              style={{ color: MODULE_TILES.workout.ink }}
              numberOfLines={1}
            >
              {workoutCopy.headline}
            </Text>
            <Text
              variant="caption"
              className="font-semibold opacity-[0.76]"
              style={{ color: MODULE_TILES.workout.ink }}
              numberOfLines={1}
            >
              {workoutCopy.subtitle}
            </Text>
          </View>

          <View className="absolute right-3 -bottom-1.5" pointerEvents="none">
            <MaterialIcons
              name="fitness-center"
              size={60}
              color={MODULE_TILES.workout.onTileFill}
              style={{ opacity: 0.16 }}
            />
          </View>
        </Pressable>
      );
    }

    return (
      <Pressable
        key="calories"
        accessibilityRole="button"
        accessibilityLabel={`Open Nutrition. ${calories.consumed} of ${calories.goal} kilocalories`}
        onPress={onOpenNutrition}
        className="rounded-[20px] px-4 py-3.5 overflow-hidden relative"
        style={({ pressed }) => ({
          backgroundColor: MODULE_TILES.nutrition.tile,
          opacity: pressed ? 0.92 : 1,
        })}
      >
        <View className="gap-1 z-[1]">
          <View className="flex-row items-center justify-between mb-0.5">
            <View className="flex-row items-center gap-1.5">
              <MaterialIcons name="restaurant" size={15} color={MODULE_TILES.nutrition.ink} />
              <Text
                variant="caption"
                className="text-xs font-bold"
                style={{ color: MODULE_TILES.nutrition.ink }}
              >
                Nutrition
              </Text>
            </View>
            <MaterialIcons name="north-east" size={16} color={MODULE_TILES.nutrition.ink} />
          </View>

          <View className="flex-row items-baseline gap-1.5">
            <Text
              variant="titleMd"
              className="font-black tabular-nums"
              style={{ color: MODULE_TILES.nutrition.ink }}
            >
              {calories.consumed.toLocaleString()}
            </Text>
            <Text
              variant="caption"
              className="font-bold opacity-[0.72] tabular-nums"
              style={{ color: MODULE_TILES.nutrition.ink }}
            >
              / {calories.goal.toLocaleString()} kcal
            </Text>
          </View>

          <View className="flex-row items-center gap-2.5 mt-1.5">
            <MacroMiniBar
              label={`P ${Math.round(macros.protein)}g`}
              pct={clampPct(macros.protein, macros.proteinGoal)}
              ink={MODULE_TILES.nutrition.ink}
              track={MODULE_TILES.nutrition.onTileTrack}
              fill={MODULE_TILES.nutrition.onTileFill}
            />
            <MacroMiniBar
              label={`C ${Math.round(macros.carbs)}g`}
              pct={clampPct(macros.carbs, macros.carbsGoal)}
              ink={MODULE_TILES.nutrition.ink}
              track={MODULE_TILES.nutrition.onTileTrack}
              fill={MODULE_TILES.nutrition.onTileFill}
            />
            <MacroMiniBar
              label={`F ${Math.round(macros.fats)}g`}
              pct={clampPct(macros.fats, macros.fatsGoal)}
              ink={MODULE_TILES.nutrition.ink}
              track={MODULE_TILES.nutrition.onTileTrack}
              fill={MODULE_TILES.nutrition.onTileFill}
            />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View className="gap-3">
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'activities') {
          return (
            <View key={`activities-${blockIndex}`} className="gap-2.5">
              {block.showHeader ? (
                <View className="flex-row items-center justify-between px-0.5">
                  <Text variant="titleMd" className="font-extrabold" style={{ color: tokens.text }}>
                    Your Activities
                  </Text>
                  <Text variant="caption" tone="muted" className="font-semibold">
                    Quick access
                  </Text>
                </View>
              ) : null}

              <View className="gap-2.5">
                {block.items.map((cardId) => renderActivityCard(cardId))}
              </View>
            </View>
          );
        }

        return (
          <Fragment key="progress">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Level & Streak card — open achievements. Level ${currentLevel} ${levelTitle}. ${xpInto} of ${xpNext} XP to level ${currentLevel + 1}`}
              onPress={onOpenMomentum}
              className="rounded-[20px] border px-4 py-3.5 flex-row items-center gap-3"
              style={({ pressed }) => ({
                backgroundColor: tokens.surface,
                borderColor: tokens.border,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <MomentumMedal size={46} />
              <View className="flex-1 min-w-0 gap-0.5">
                <Text
                  variant="caption"
                  tone="muted"
                  className="font-extrabold"
                  style={{ fontSize: 10, letterSpacing: 0.8 }}
                >
                  LEVEL {currentLevel}
                </Text>
                <Text
                  variant="bodyMd"
                  className="font-extrabold"
                  style={{ color: tokens.text }}
                  numberOfLines={1}
                >
                  {levelTitle}
                </Text>
                <Text variant="caption" tone="muted" className="tabular-nums" numberOfLines={1}>
                  {xpInto} / {xpNext} XP to level {currentLevel + 1}
                </Text>
              </View>
              <View
                className="w-[30px] h-[30px] rounded-[10px] items-center justify-center"
                style={{ backgroundColor: tokens.surfaceElevated }}
              >
                <MaterialIcons name="chevron-right" size={18} color={tokens.textMuted} />
              </View>
            </Pressable>

            <View
              className="rounded-[20px] border px-4 py-3.5 gap-2.5"
              style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
            >
              <View className="flex-row items-center justify-between">
                <Text
                  variant="label"
                  className="text-sm font-extrabold"
                  style={{ color: tokens.text }}
                >
                  Consistency
                </Text>
                <Text variant="caption" tone="muted" className="font-semibold">
                  7 days
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-1.5">
                {effectiveWeek.map((day) => {
                  const isToday = day.dateKey === todayKey;
                  const bg =
                    day.active && isToday
                      ? MODULE_TILES.today.tile
                      : day.active
                        ? MODULE_TILES.habits.tile
                        : day.frozen
                          ? MODULE_TILES.todos.tile
                          : tokens.surfaceElevated;
                  const iconName =
                    day.active && isToday
                      ? 'local-fire-department'
                      : day.active
                        ? 'check'
                        : day.frozen
                          ? 'ac-unit'
                          : null;
                  const iconColor =
                    day.active && isToday
                      ? MODULE_TILES.today.ink
                      : day.active
                        ? MODULE_TILES.habits.ink
                        : MODULE_TILES.todos.ink;

                  return (
                    <View key={day.dateKey} className="flex-1 items-center gap-[5px]">
                      <View
                        className="w-full h-7 rounded-lg items-center justify-center"
                        style={{
                          backgroundColor: bg,
                          borderColor: isToday && !day.active ? tokens.borderStrong : 'transparent',
                          borderWidth: isToday && !day.active ? 1 : 0,
                        }}
                      >
                        {iconName ? (
                          <MaterialIcons name={iconName} size={14} color={iconColor} />
                        ) : null}
                      </View>
                      <Text
                        variant="caption"
                        tone={isToday ? 'default' : 'muted'}
                        className={isToday ? 'font-extrabold' : 'font-semibold'}
                        style={{ fontSize: 11 }}
                      >
                        {dayInitialFromDateKey(day.dateKey)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

function MacroMiniBar({
  label,
  pct,
  ink,
  track,
  fill,
}: {
  label: string;
  pct: number;
  ink: string;
  track: string;
  fill: string;
}) {
  return (
    <View className="flex-1 gap-1">
      <Text
        variant="caption"
        className="font-bold opacity-[0.84] tabular-nums"
        style={{ color: ink, fontSize: 11 }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: track }}>
        <View className="h-full rounded-full" style={{ backgroundColor: fill, width: `${pct}%` }} />
      </View>
    </View>
  );
}
