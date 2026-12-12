import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';

import { POMODORO_SECTION_KEY } from '@/constants/sectionColors';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { useSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { buildDateRangeOldestFirst, timestampToLocalDateKey, toDateKey } from '@/lib/time';
import { createPreferencePrecedenceGuard } from '@/lib/preferencePrecedence';
import { Button } from '@/core/ui/Button';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { SkeletonBlock } from '@/core/ui/SkeletonBlock';
import { spacing, layout, radius } from '@/core/theme/designTokens';

import { GamificationCard } from './cards/GamificationCard';
import { ShellRewardChips } from '@/features/gamification/ShellRewardChips';
import { useGamification } from '@/features/gamification/gamificationContext';
import {
  getCalorieGoal,
  hasCalorieEntriesInRange,
  listCalorieEntries,
} from '@/features/calories/calories.data';
import {
  getAllHabitCompletionsForRange,
  incrementHabit,
  listHabits,
} from '@/features/habits/habits.data';
import {
  getHabitTargetForDate,
  isHabitScheduledOn,
  parseHabitRuleHistory,
} from '@/features/habits/habits.domain';
import {
  getPomodoroActiveTimer,
  listPomodoroSessionsForDateRange,
} from '@/features/pomodoro/pomodoro.data';
import { listTodos, toggleTodo } from '@/features/todos/todos.data';
import { dedupeActiveDailyRecurringTodos } from '@/features/todos/todos.domain';
import type { Habit, Todo } from '@/core/db/types';
import {
  getWorkoutSessionDraft,
  listRoutines,
  listWorkoutLogsForRange,
  resolveWorkoutScheduleForDate,
} from '@/features/workout/workout.data';

import { CaloriesCard } from './cards/CaloriesCard';
import { FocusCard } from './cards/FocusCard';
import { HabitsCard } from './cards/HabitsCard';
import { TodosCard } from './cards/TodosCard';
import { WorkoutCard } from './cards/WorkoutCard';
import { CustomizeCardsPanel } from './CustomizeCardsPanel';
import { FirstRunOnboardingCard } from './FirstRunOnboardingCard';
import { TodayChecklistCard, type TodayChecklistHabit } from './TodayChecklistCard';
import { TodayProgressStrip } from './TodayProgressStrip';
import { loadCardLayout, saveCardLayout } from './cardLayout.storage';
import {
  formatTodayHeading,
  getGreeting,
  hasTrackedDashboardData,
  listEmptyStateCtas,
  pickNextBestAction,
  shapeCaloriesSummary,
  shapeFocusWeekSummary,
  shapeHabitsSummary,
  shapeTodosSummary,
  shapeWorkoutSummary,
  type CaloriesSummary,
  type DashboardDataPresence,
  type EmptyStateCta,
  type FocusWeekSummary,
  type HabitsSummary,
  type NextBestAction,
  type OverviewCardId,
  type TodosSummary,
  type WorkoutSummary,
} from './overview.domain';

type OverviewSummaries = {
  todos: TodosSummary;
  habits: HabitsSummary;
  focus: FocusWeekSummary;
  workout: WorkoutSummary;
  calories: CaloriesSummary;
};

const EMPTY_SUMMARIES: OverviewSummaries = {
  todos: {
    overdueCount: 0,
    dueTodayCount: 0,
    pendingCount: 0,
    completedTodayCount: 0,
    preview: [],
  },
  habits: { scheduledToday: 0, completedToday: 0, rings: [] },
  focus: { focusMinutes: 0, sessionCount: 0, perDayMinutes: [] },
  workout: { sessionsThisWeek: 0, lastWorkoutName: null, lastWorkoutDateKey: null },
  calories: { consumed: 0, goal: 0, remaining: 0, ratio: 0 },
};

type OverviewLoadResult = {
  summaries: OverviewSummaries;
  nextBestAction: NextBestAction | null;
  todayTasks: Todo[];
  todayHabits: TodayChecklistHabit[];
  focusTimerActive: boolean;
  focusTimerPaused: boolean;
  /** Raw dataset presence for the zero-data gate (see hasTrackedDashboardData). */
  presence: Omit<DashboardDataPresence, 'workoutTodayState'>;
};

async function loadSummaries(): Promise<OverviewLoadResult> {
  const today = toDateKey();
  const weekKeys = buildDateRangeOldestFirst(7);
  const weekStart = weekKeys[0];

  const [
    todos,
    habits,
    completionsToday,
    weekSessions,
    weekLogs,
    routines,
    calorieEntries,
    calorieGoal,
    weekCalorieEntriesInUse,
    focusTimerIntent,
    todayWorkoutSchedule,
    workoutDraft,
  ] = await Promise.all([
    listTodos(),
    listHabits(),
    getAllHabitCompletionsForRange(today, today),
    listPomodoroSessionsForDateRange(weekStart, today),
    listWorkoutLogsForRange(weekStart, today),
    listRoutines(),
    listCalorieEntries(today),
    getCalorieGoal(),
    hasCalorieEntriesInRange(weekStart, today),
    getPomodoroActiveTimer(),
    resolveWorkoutScheduleForDate(today),
    getWorkoutSessionDraft(),
  ]);

  const routineNames = new Map(routines.map((routine) => [routine.id, routine.name]));
  const completedWorkoutToday = weekLogs.some((log) => {
    const completedAt = log.completed_at;
    return completedAt ? timestampToLocalDateKey(completedAt) === today : false;
  });
  const plannedWorkoutName = todayWorkoutSchedule.routineId
    ? (routineNames.get(todayWorkoutSchedule.routineId) ?? null)
    : null;
  const todayWorkoutState = workoutDraft
    ? 'resumable'
    : completedWorkoutToday
      ? 'completed'
      : todayWorkoutSchedule.planKind === 'workout' && todayWorkoutSchedule.routineId
        ? 'planned'
        : todayWorkoutSchedule.planKind === 'rest'
          ? 'rest'
          : 'unplanned';

  const summaries: OverviewSummaries = {
    todos: shapeTodosSummary(todos, today),
    habits: shapeHabitsSummary(habits, completionsToday, today),
    focus: shapeFocusWeekSummary(weekSessions, weekKeys),
    workout: shapeWorkoutSummary(weekLogs, routineNames, weekKeys, {
      state: todayWorkoutState,
      plannedWorkoutName,
    }),
    calories: shapeCaloriesSummary(calorieEntries, calorieGoal.calories),
  };

  // A persisted timer intent only counts as running/pausable when it belongs
  // to today; stale intents from previous days are ignored.
  const focusTimerActive =
    focusTimerIntent !== null &&
    !Number.isNaN(new Date(focusTimerIntent.startedAtIso).getTime()) &&
    timestampToLocalDateKey(focusTimerIntent.startedAtIso) === today;
  const focusTimerPaused = focusTimerActive && focusTimerIntent?.pausedRemainingSeconds != null;

  const todayTasks = dedupeActiveDailyRecurringTodos(
    todos.filter(
      (todo) => todo.completed === 0 && todo.due_date !== null && todo.due_date <= today,
    ),
  );

  const completionByHabit = new Map(completionsToday.map((c) => [c.habit_id, c.count]));
  const todayHabits: TodayChecklistHabit[] = [];
  for (const habit of habits) {
    if ((habit.status ?? 'active') !== 'active') continue;
    const creationDateKey = timestampToLocalDateKey(habit.created_at);
    const rules = parseHabitRuleHistory(habit.rule_history);
    if (!isHabitScheduledOn(rules, today, habit.target_per_day, creationDateKey)) continue;
    const target = getHabitTargetForDate(rules, today, habit.target_per_day, creationDateKey);
    const count = completionByHabit.get(habit.id) ?? 0;
    todayHabits.push({
      habit,
      count,
      target,
      completed: count >= target,
    });
  }

  return {
    summaries,
    todayTasks,
    todayHabits,
    focusTimerActive,
    focusTimerPaused,
    presence: {
      todosTotal: todos.length,
      habitsTotal: habits.length,
      routinesTotal: routines.length,
      focusSessionsInWindow: weekSessions.length,
      workoutsInWindow: weekLogs.length,
      caloriesToday: calorieEntries.length,
      calorieHistoryInWindow: weekCalorieEntriesInUse,
    },
    nextBestAction: pickNextBestAction({
      todayKey: today,
      todos: summaries.todos,
      habits: summaries.habits,
      focus: summaries.focus,
      focusTimerActive,
      workout: summaries.workout,
      workoutRoutineCount: routines.length,
      calories: summaries.calories,
      caloriesInUse: weekCalorieEntriesInUse,
    }),
  };
}

export function OverviewScreen({ isActive }: { isActive: boolean }) {
  const { setActiveSection, openSettings, openQuickCapture, openAssistant } = useAppNavigation();
  const { recordAction } = useGamification();
  const dayGeneration = useDayRolloverGeneration();
  const { tokens, sectionAccents } = useAppTheme();

  const [cardLayout, setCardLayout] = useState<OverviewCardId[]>([]);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<OverviewSummaries>(EMPTY_SUMMARIES);
  const [todayTasks, setTodayTasks] = useState<Todo[]>([]);
  const [todayHabits, setTodayHabits] = useState<TodayChecklistHabit[]>([]);
  const [focusTimerActive, setFocusTimerActive] = useState(false);
  const [focusTimerPaused, setFocusTimerPaused] = useState(false);
  const [presence, setPresence] = useState<OverviewLoadResult['presence'] | null>(null);
  const [, setNextBestAction] = useState<NextBestAction | null>(null);
  const refreshRequestRef = useRef(0);
  const mountedRef = useRef(true);
  /** Card-layout hydration must never overwrite an explicit customize action
   *  that landed while the async layout load was still in flight (F-05). */
  const cardLayoutPrecedence = useMemo(() => createPreferencePrecedenceGuard(), []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const requestId = ++refreshRequestRef.current;
    const isCurrent = () => mountedRef.current && refreshRequestRef.current === requestId;
    setIsRefreshing(true);
    try {
      const [nextLayout, nextLoad] = await Promise.all([loadCardLayout(), loadSummaries()]);
      if (!isCurrent()) return;
      if (cardLayoutPrecedence.shouldApplyPersisted()) setCardLayout(nextLayout);
      setSummaries(nextLoad.summaries);
      setTodayTasks(nextLoad.todayTasks);
      setTodayHabits(nextLoad.todayHabits);
      setFocusTimerActive(nextLoad.focusTimerActive);
      setFocusTimerPaused(nextLoad.focusTimerPaused);
      setPresence(nextLoad.presence);
      setNextBestAction(nextLoad.nextBestAction);
      setLoadError(null);
    } catch (err) {
      if (!isCurrent()) return;
      // F7: a failed load must stay visible — per-card empty copy would read
      // as fake "all clear" data. The error panel below offers a retry.
      console.error('[OverviewScreen] refresh failed', err);
      setLoadError(err instanceof Error ? err.message : 'Could not load your dashboard.');
    } finally {
      if (isCurrent()) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [cardLayoutPrecedence]);

  const refreshToday = useCallback(() => {
    void refresh();
  }, [refresh]);
  useSectionRefresh('overview', refreshToday, isActive);

  useActiveForegroundRefresh(
    isActive,
    useCallback(() => {
      void refresh();
    }, [refresh]),
    dayGeneration,
  );

  const handleLayoutChange = useCallback(
    (next: OverviewCardId[]) => {
      cardLayoutPrecedence.markChoiceMade();
      setCardLayout(next);
      saveCardLayout(next).catch((err) =>
        console.error('[OverviewScreen] saveCardLayout failed', err),
      );
    },
    [cardLayoutPrecedence],
  );

  const renderCard = useCallback(
    (id: OverviewCardId) => {
      switch (id) {
        case 'progress':
          return <GamificationCard />;
        case 'todos':
          return <TodosCard summary={summaries.todos} loading={isLoading} />;
        case 'habits':
          return <HabitsCard summary={summaries.habits} loading={isLoading} />;
        case 'focus':
          return (
            <FocusCard
              summary={
                summaries.focus.perDayMinutes.length > 0
                  ? summaries.focus
                  : {
                      ...summaries.focus,
                      perDayMinutes: buildDateRangeOldestFirst(7).map((dateKey) => ({
                        dateKey,
                        minutes: 0,
                      })),
                    }
              }
              loading={isLoading}
            />
          );
        case 'workout':
          return <WorkoutCard summary={summaries.workout} loading={isLoading} />;
        case 'calories':
          return <CaloriesCard summary={summaries.calories} loading={isLoading} />;
      }
    },
    [isLoading, summaries],
  );

  const greeting = getGreeting(new Date().getHours());
  const todayHeading = formatTodayHeading(new Date());
  const todayKey = toDateKey();
  const hasAnyData =
    presence !== null &&
    hasTrackedDashboardData({
      ...presence,
      workoutTodayState: summaries.workout.todayState,
    });
  const starterCtas = listEmptyStateCtas(summaries);
  const openCtaDestination = useCallback(
    (cta: EmptyStateCta) => {
      setActiveSection(cta.destination.section);
    },
    [setActiveSection],
  );

  const handleChecklistToggleTodo = useCallback(
    async (todo: Todo) => {
      try {
        await toggleTodo(todo);
        if (todo.completed === 0) {
          void recordAction('todo', todo.id);
        }
        await refresh();
      } catch (err) {
        console.error('[OverviewScreen] checklist toggleTodo failed', err);
      }
    },
    [recordAction, refresh],
  );

  const handleChecklistIncrementHabit = useCallback(
    async (habit: Habit) => {
      try {
        const result = await incrementHabit(habit.id, toDateKey());
        if (result.count > 0) {
          void recordAction('habit', habit.id);
        }
        await refresh();
      } catch (err) {
        console.error('[OverviewScreen] checklist incrementHabit failed', err);
      }
    },
    [recordAction, refresh],
  );

  const { width } = useWindowDimensions();
  // ≥1024: the operational core stays in the main column and secondary
  // reflection modules (Momentum Garden, weekly review) move beside it —
  // wide layouts use space intentionally instead of stretching a phone stack
  // (W5: defect SUR-02).
  const isWideLayout = width >= 1024;
  // Phone/tablet widths (360–599): the streak/XP chips move to their own row
  // under the title so the date and greeting never wrap (P11 r2). At ≥600 the
  // P10 inline header still applies.
  const isNarrowHeader = width < 600;

  return (
    <View className="flex-1" style={{ backgroundColor: tokens.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: layout.pagePadding,
          paddingTop: spacing.md,
          paddingBottom: 180,
        }}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={sectionAccents[POMODORO_SECTION_KEY].fill}
            colors={[sectionAccents[POMODORO_SECTION_KEY].fill]}
          />
        }
      >
        <View
          className="mx-auto w-full"
          style={{ maxWidth: isWideLayout ? layout.dashboardMaxWidth : layout.contentMaxWidth }}
        >
          <View style={{ gap: spacing.md }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: spacing.md,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  variant="label"
                  tone="muted"
                  numberOfLines={1}
                  style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}
                >
                  {todayHeading}
                </Text>
                <Text
                  variant="titleLg"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.9}
                >
                  {greeting}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                {/* Single non-duplicated Streak/XP pill: on desktop >=1024 the
                    wide sidebar owns ShellRewardChips; on narrow/tablet Today
                    header owns it. */}
                {isNarrowHeader || isWideLayout ? null : <ShellRewardChips />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isCustomizing ? 'Done customizing' : 'Customize dashboard'}
                  accessibilityState={{ selected: isCustomizing }}
                  onPress={() => setIsCustomizing((prev) => !prev)}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: radius.full,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isCustomizing
                      ? sectionAccents[POMODORO_SECTION_KEY].fill
                      : tokens.surface,
                    borderWidth: 1.5,
                    borderColor: isCustomizing
                      ? sectionAccents[POMODORO_SECTION_KEY].fill
                      : tokens.border,
                  }}
                >
                  <MaterialIcons
                    name={isCustomizing ? 'check' : 'tune'}
                    size={20}
                    color={isCustomizing ? tokens.onSolid : tokens.text}
                  />
                </Pressable>
                {isNarrowHeader ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Open assistant"
                      onPress={openAssistant}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radius.full,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: tokens.surface,
                        borderWidth: 1.5,
                        borderColor: tokens.border,
                      }}
                    >
                      <MaterialIcons name="auto-awesome" size={19} color={tokens.text} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Quick capture"
                      onPress={openQuickCapture}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radius.full,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: tokens.button,
                      }}
                    >
                      <MaterialIcons name="add" size={20} color={tokens.buttonText} />
                    </Pressable>
                  </>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open settings"
                  onPress={openSettings}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: radius.full,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: tokens.surface,
                    borderWidth: 1.5,
                    borderColor: tokens.border,
                  }}
                >
                  <MaterialIcons name="settings" size={20} color={tokens.text} />
                </Pressable>
              </View>
            </View>

            {isNarrowHeader ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <ShellRewardChips />
              </View>
            ) : null}
          </View>

          {isCustomizing ? (
            <View className="mt-5">
              <CustomizeCardsPanel layout={cardLayout} onChange={handleLayoutChange} />
            </View>
          ) : null}

          {!isLoading && !loadError ? (
            <View
              className="mt-5"
              style={{
                flexDirection: isWideLayout ? 'row' : 'column',
                alignItems: isWideLayout ? 'flex-start' : 'stretch',
                gap: spacing.lg,
              }}
            >
              <View style={{ flex: isWideLayout ? 1.15 : undefined, gap: spacing.md }}>
                <TodayChecklistCard
                  todayTasks={todayTasks}
                  todayHabits={todayHabits}
                  focusTimerActive={focusTimerActive}
                  focusTimerPaused={focusTimerPaused}
                  workoutState={summaries.workout.todayState}
                  plannedWorkoutName={summaries.workout.plannedWorkoutName ?? null}
                  hasWorkoutRoutines={(presence?.routinesTotal ?? 0) > 0}
                  onToggleTodo={(todo) => {
                    void handleChecklistToggleTodo(todo);
                  }}
                  onIncrementHabit={(habit) => {
                    void handleChecklistIncrementHabit(habit);
                  }}
                  onOpenFocus={() => setActiveSection('pomodoro')}
                  onOpenWorkout={() => setActiveSection('workout')}
                  onOpenTodos={() => setActiveSection('todos')}
                  onOpenHabits={() => setActiveSection('habits')}
                />
                <TodayProgressStrip
                  todayKey={todayKey}
                  todos={summaries.todos}
                  habits={summaries.habits}
                  focus={summaries.focus}
                  workout={summaries.workout}
                  calories={summaries.calories}
                />
              </View>
              <View style={{ flex: isWideLayout ? 0.85 : undefined, gap: spacing.md }}>
                {cardLayout.map((id) => (
                  <View key={id}>{renderCard(id)}</View>
                ))}
                {!isCustomizing && !hasAnyData ? (
                  <EmptyStateCard
                    accentColor={sectionAccents[POMODORO_SECTION_KEY].fill}
                    title="Nothing tracked yet"
                    description="Start with any feature and this dashboard will begin filling in automatically."
                  >
                    <View className="flex-row flex-wrap items-center justify-center gap-2">
                      {starterCtas.map((cta, index) => (
                        <Button
                          key={cta.label}
                          label={cta.label}
                          size="sm"
                          variant={index === 0 ? 'primary' : 'secondary'}
                          color={
                            index === 0 ? sectionAccents[POMODORO_SECTION_KEY].fill : undefined
                          }
                          onPress={() => openCtaDestination(cta)}
                        />
                      ))}
                    </View>
                  </EmptyStateCard>
                ) : null}
                {!isCustomizing ? (
                  <FirstRunOnboardingCard
                    hasAnyData={hasAnyData}
                    onDataChanged={() => {
                      void refresh();
                    }}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {isLoading && !isRefreshing ? (
            <View style={{ marginTop: spacing.xl, gap: spacing.lg }}>
              <SkeletonBlock height={168} radius={radius.lg} />
              <SkeletonBlock height={112} radius={radius.lg} />
              <SkeletonBlock height={140} radius={radius.lg} />
            </View>
          ) : loadError ? (
            <EmptyStateCard
              accentColor={sectionAccents[POMODORO_SECTION_KEY].fill}
              title="Your dashboard couldn't load"
              description={loadError}
            >
              <Button
                label="Try again"
                accessibilityLabel="Retry loading the dashboard"
                icon="refresh"
                onPress={() => {
                  void refresh();
                }}
              />
            </EmptyStateCard>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
