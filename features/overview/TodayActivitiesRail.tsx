import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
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

export type TodayActivitiesRailProps = {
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
  const hasActivities = showFocus || showWorkout || showNutrition;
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

  return (
    <View style={styles.rail}>
      {hasActivities ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text variant="titleMd" style={{ color: tokens.text, fontWeight: '800' }}>
              Your Activities
            </Text>
            <Text variant="caption" tone="muted" style={{ fontWeight: '600' }}>
              Quick access
            </Text>
          </View>

          <View style={styles.activityList}>
            {showFocus ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open Focus. ${focusHeadline}. ${focusSubtitle}`}
                onPress={onOpenFocus}
                style={({ pressed }) => [
                  styles.activityCard,
                  {
                    backgroundColor: MODULE_TILES.focus.tile,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View style={styles.activityContent}>
                  <View style={styles.activityTopRow}>
                    <View style={styles.activityLabelRow}>
                      <MaterialIcons name="timer" size={15} color={MODULE_TILES.focus.ink} />
                      <Text
                        variant="caption"
                        style={[styles.activityLabel, { color: MODULE_TILES.focus.ink }]}
                      >
                        Focus
                      </Text>
                    </View>
                    <MaterialIcons name="north-east" size={16} color={MODULE_TILES.focus.ink} />
                  </View>

                  <Text
                    variant="titleMd"
                    style={[styles.activityHeadline, { color: MODULE_TILES.focus.ink }]}
                    numberOfLines={1}
                  >
                    {focusHeadline}
                  </Text>
                  <Text
                    variant="caption"
                    style={[styles.activitySubtitle, { color: MODULE_TILES.focus.ink }]}
                    numberOfLines={1}
                  >
                    {focusSubtitle}
                  </Text>
                </View>

                <View style={styles.watermark} pointerEvents="none">
                  <MaterialIcons
                    name="schedule"
                    size={62}
                    color={MODULE_TILES.focus.onTileFill}
                    style={{ opacity: 0.16 }}
                  />
                </View>
              </Pressable>
            ) : null}

            {showWorkout ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open Workout. ${workoutCopy.headline}. ${workoutCopy.subtitle}`}
                onPress={onOpenWorkout}
                style={({ pressed }) => [
                  styles.activityCard,
                  {
                    backgroundColor: MODULE_TILES.workout.tile,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View style={styles.activityContent}>
                  <View style={styles.activityTopRow}>
                    <View style={styles.activityLabelRow}>
                      <MaterialIcons
                        name="fitness-center"
                        size={15}
                        color={MODULE_TILES.workout.ink}
                      />
                      <Text
                        variant="caption"
                        style={[styles.activityLabel, { color: MODULE_TILES.workout.ink }]}
                      >
                        Workout
                      </Text>
                    </View>
                    <MaterialIcons name="north-east" size={16} color={MODULE_TILES.workout.ink} />
                  </View>

                  <Text
                    variant="titleMd"
                    style={[styles.activityHeadline, { color: MODULE_TILES.workout.ink }]}
                    numberOfLines={1}
                  >
                    {workoutCopy.headline}
                  </Text>
                  <Text
                    variant="caption"
                    style={[styles.activitySubtitle, { color: MODULE_TILES.workout.ink }]}
                    numberOfLines={1}
                  >
                    {workoutCopy.subtitle}
                  </Text>
                </View>

                <View style={styles.watermark} pointerEvents="none">
                  <MaterialIcons
                    name="fitness-center"
                    size={60}
                    color={MODULE_TILES.workout.onTileFill}
                    style={{ opacity: 0.16 }}
                  />
                </View>
              </Pressable>
            ) : null}

            {showNutrition ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open Nutrition. ${calories.consumed} of ${calories.goal} kilocalories`}
                onPress={onOpenNutrition}
                style={({ pressed }) => [
                  styles.activityCard,
                  {
                    backgroundColor: MODULE_TILES.nutrition.tile,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <View style={styles.activityContent}>
                  <View style={styles.activityTopRow}>
                    <View style={styles.activityLabelRow}>
                      <MaterialIcons
                        name="restaurant"
                        size={15}
                        color={MODULE_TILES.nutrition.ink}
                      />
                      <Text
                        variant="caption"
                        style={[styles.activityLabel, { color: MODULE_TILES.nutrition.ink }]}
                      >
                        Nutrition
                      </Text>
                    </View>
                    <MaterialIcons name="north-east" size={16} color={MODULE_TILES.nutrition.ink} />
                  </View>

                  <View style={styles.kcalRow}>
                    <Text
                      variant="titleMd"
                      style={[styles.activityHeadline, { color: MODULE_TILES.nutrition.ink }]}
                    >
                      {calories.consumed.toLocaleString()}
                    </Text>
                    <Text
                      variant="caption"
                      style={[styles.kcalGoal, { color: MODULE_TILES.nutrition.ink }]}
                    >
                      / {calories.goal.toLocaleString()} kcal
                    </Text>
                  </View>

                  <View style={styles.macroRow}>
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
            ) : null}
          </View>
        </View>
      ) : null}

      {showProgress ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open Momentum. Level ${currentLevel} ${levelTitle}. ${xpInto} of ${xpNext} XP to level ${currentLevel + 1}`}
            onPress={onOpenMomentum}
            style={({ pressed }) => [
              styles.surfaceCard,
              styles.levelCard,
              {
                backgroundColor: tokens.surface,
                borderColor: tokens.border,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <MomentumMedal size={46} />
            <View style={styles.levelBody}>
              <Text variant="caption" tone="muted" style={styles.levelKicker}>
                LEVEL {currentLevel}
              </Text>
              <Text
                variant="bodyMd"
                style={{ color: tokens.text, fontWeight: '800' }}
                numberOfLines={1}
              >
                {levelTitle}
              </Text>
              <Text
                variant="caption"
                tone="muted"
                style={{ fontVariant: ['tabular-nums'] }}
                numberOfLines={1}
              >
                {xpInto} / {xpNext} XP to level {currentLevel + 1}
              </Text>
            </View>
            <View style={[styles.chevronPill, { backgroundColor: tokens.surfaceElevated }]}>
              <MaterialIcons name="chevron-right" size={18} color={tokens.textMuted} />
            </View>
          </Pressable>

          <View
            style={[
              styles.surfaceCard,
              styles.consistencyCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <View style={styles.consistencyHeader}>
              <Text variant="label" style={{ color: tokens.text, fontWeight: '800', fontSize: 14 }}>
                Consistency
              </Text>
              <Text variant="caption" tone="muted" style={{ fontWeight: '600' }}>
                7 days
              </Text>
            </View>

            <View style={styles.consistencyGrid}>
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
                  <View key={day.dateKey} style={styles.dayCellWrap}>
                    <View
                      style={[
                        styles.dayCell,
                        {
                          backgroundColor: bg,
                          borderColor: isToday && !day.active ? tokens.borderStrong : 'transparent',
                          borderWidth: isToday && !day.active ? 1 : 0,
                        },
                      ]}
                    >
                      {iconName ? (
                        <MaterialIcons name={iconName} size={14} color={iconColor} />
                      ) : null}
                    </View>
                    <Text
                      variant="caption"
                      tone={isToday ? 'default' : 'muted'}
                      style={[styles.dayLetter, isToday ? { fontWeight: '800' } : null]}
                    >
                      {dayInitialFromDateKey(day.dateKey)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </>
      ) : null}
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
    <View style={styles.macroItem}>
      <Text variant="caption" style={[styles.macroLabel, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.macroTrack, { backgroundColor: track }]}>
        <View style={[styles.macroFill, { backgroundColor: fill, width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    gap: spacing.md,
  },
  section: {
    gap: spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  activityList: {
    gap: spacing.sm + 2,
  },
  activityCard: {
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  activityContent: {
    gap: 4,
    zIndex: 1,
  },
  activityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  activityLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activityLabel: {
    fontWeight: '700',
    fontSize: 12,
  },
  activityHeadline: {
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  activitySubtitle: {
    fontWeight: '600',
    opacity: 0.76,
  },
  watermark: {
    position: 'absolute',
    right: 12,
    bottom: -6,
  },
  kcalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  kcalGoal: {
    fontWeight: '700',
    opacity: 0.72,
    fontVariant: ['tabular-nums'],
  },
  macroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  macroItem: {
    flex: 1,
    gap: 4,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: '700',
    opacity: 0.84,
    fontVariant: ['tabular-nums'],
  },
  macroTrack: {
    height: 4,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  surfaceCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  levelBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  levelKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  chevronPill: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consistencyCard: {
    gap: spacing.sm + 2,
  },
  consistencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  consistencyGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayCellWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  dayCell: {
    width: '100%',
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLetter: {
    fontSize: 11,
    fontWeight: '600',
  },
});
