import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { MODULE_TILES, POMODORO_SECTION_KEY } from '@/constants/sectionColors';
import type { Habit, Todo } from '@/core/db/types';
import { useSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { SupportingHeaderActions } from '@/core/shell';
import { radius, spacing } from '@/core/theme/designTokens';
import { Button } from '@/core/ui/Button';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { TwoColumnGrid, WorkspacePage } from '@/core/ui/layout';
import { SkeletonBlock } from '@/core/ui/SkeletonBlock';
import {
  getCalorieGoal,
  hasCalorieEntriesInRange,
  listCalorieEntries,
} from '@/features/calories/calories.data';
import { useGamification } from '@/features/gamification/gamificationContext';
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
import {
  getWorkoutSessionDraft,
  listRoutines,
  listWorkoutLogsForRange,
  resolveWorkoutScheduleForDate,
} from '@/features/workout/workout.data';
import { createPreferencePrecedenceGuard } from '@/lib/preferencePrecedence';
import { buildDateRangeOldestFirst, timestampToLocalDateKey, toDateKey } from '@/lib/time';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';

import { loadCardLayout, saveCardLayout } from './cardLayout.storage';
import { CustomizeCardsPanel } from './CustomizeCardsPanel';
import { FirstRunOnboardingCard } from './FirstRunOnboardingCard';
import {
  DEFAULT_CARD_LAYOUT,
  formatTodayHeading,
  getGreeting,
  hasTrackedDashboardData,
  listEmptyStateCtas,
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
  type OverviewCardId,
  type TodosSummary,
  type WorkoutSummary,
} from './overview.domain';
import { TodayActivitiesRail, type MacroProgress } from './TodayActivitiesRail';
import type { TodayChecklistHabit } from './TodayChecklistCard';
import { TodayHabitsGrid } from './TodayHabitsGrid';
import { TodayMomentumHero } from './TodayMomentumHero';
import { TodayTodoSection } from './TodayTodoSection';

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

const EMPTY_MACROS: MacroProgress = {
  protein: 0,
  carbs: 0,
  fats: 0,
  proteinGoal: 150,
  carbsGoal: 250,
  fatsGoal: 65,
};

type OverviewLoadResult = {
  summaries: OverviewSummaries;
  todayChecklistTasks: Todo[];
  todayPendingTaskCount: number;
  todayHabits: TodayChecklistHabit[];
  focusMinutesToday: number;
  focusSessionsToday: number;
  focusTimerActive: boolean;
  focusTimerPaused: boolean;
  macros: MacroProgress;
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

  let focusSecondsToday = 0;
  let focusSessionsToday = 0;
  for (const session of weekSessions) {
    if (session.session_type !== 'focus') continue;
    const parsed = new Date(session.started_at);
    if (Number.isNaN(parsed.getTime())) continue;
    if (timestampToLocalDateKey(session.started_at) === today) {
      focusSecondsToday += session.duration_seconds;
      focusSessionsToday += 1;
    }
  }
  const focusMinutesToday = Math.round(focusSecondsToday / 60);

  const focusTimerActive =
    focusTimerIntent !== null &&
    !Number.isNaN(new Date(focusTimerIntent.startedAtIso).getTime()) &&
    timestampToLocalDateKey(focusTimerIntent.startedAtIso) === today;
  const focusTimerPaused = focusTimerActive && focusTimerIntent?.pausedRemainingSeconds != null;

  const dueTodayOrOverduePending = dedupeActiveDailyRecurringTodos(
    todos.filter(
      (todo) => todo.completed === 0 && todo.due_date !== null && todo.due_date <= today,
    ),
  );
  const completedTodayTodos = todos.filter(
    (todo) =>
      todo.completed === 1 &&
      typeof todo.completed_at === 'string' &&
      timestampToLocalDateKey(todo.completed_at) === today,
  );
  // Show overdue + due-today pending tasks first, then tasks completed today;
  // when nothing is due/overdue, retain the fallback pending preview alongside
  // any completed-today items so completing one undated task does not hide the
  // rest of the actionable preview or collapse the denominator to 1/1.
  const activePendingPool =
    dueTodayOrOverduePending.length > 0 ? dueTodayOrOverduePending : summaries.todos.preview;
  const completedIds = new Set(completedTodayTodos.map((t) => t.id));
  const pendingNotCompleted = activePendingPool.filter((t) => !completedIds.has(t.id));
  const todayChecklistTasks = [...pendingNotCompleted, ...completedTodayTodos];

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

  let protein = 0;
  let carbs = 0;
  let fats = 0;
  for (const entry of calorieEntries) {
    protein += entry.protein ?? 0;
    carbs += entry.carbs ?? 0;
    fats += entry.fats ?? 0;
  }

  return {
    summaries,
    todayChecklistTasks,
    todayPendingTaskCount: pendingNotCompleted.length,
    todayHabits,
    focusMinutesToday,
    focusSessionsToday,
    focusTimerActive,
    focusTimerPaused,
    macros: {
      protein,
      carbs,
      fats,
      proteinGoal: calorieGoal.protein,
      carbsGoal: calorieGoal.carbs,
      fatsGoal: calorieGoal.fats,
    },
    presence: {
      todosTotal: todos.length,
      habitsTotal: habits.length,
      routinesTotal: routines.length,
      focusSessionsInWindow: weekSessions.length,
      workoutsInWindow: weekLogs.length,
      caloriesToday: calorieEntries.length,
      calorieHistoryInWindow: weekCalorieEntriesInUse,
    },
  };
}

export function OverviewScreen({ isActive }: { isActive: boolean }) {
  const {
    setActiveSection,
    setActiveDestination,
    openHabit,
    openQuickCapture,
    registerScrollTarget,
  } = useAppNavigation();
  const { snapshot, recordAction } = useGamification();
  const dayGeneration = useDayRolloverGeneration();
  const { tokens, sectionAccents } = useAppTheme();

  const scrollRef = useRef<ScrollView | null>(null);
  const [cardLayout, setCardLayout] = useState<OverviewCardId[]>(DEFAULT_CARD_LAYOUT);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<OverviewSummaries>(EMPTY_SUMMARIES);
  const [todayChecklistTasks, setTodayChecklistTasks] = useState<Todo[]>([]);
  const [todayPendingTaskCount, setTodayPendingTaskCount] = useState(0);
  const [todayHabits, setTodayHabits] = useState<TodayChecklistHabit[]>([]);
  const [focusMinutesToday, setFocusMinutesToday] = useState(0);
  const [focusSessionsToday, setFocusSessionsToday] = useState(0);
  const [focusTimerActive, setFocusTimerActive] = useState(false);
  const [focusTimerPaused, setFocusTimerPaused] = useState(false);
  const [macros, setMacros] = useState<MacroProgress>(EMPTY_MACROS);
  const [presence, setPresence] = useState<OverviewLoadResult['presence'] | null>(null);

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

  useEffect(() => {
    return registerScrollTarget('overview', () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [registerScrollTarget]);

  const refresh = useCallback(async () => {
    const requestId = ++refreshRequestRef.current;
    const isCurrent = () => mountedRef.current && refreshRequestRef.current === requestId;
    setIsRefreshing(true);
    try {
      const [nextLayout, nextLoad] = await Promise.all([loadCardLayout(), loadSummaries()]);
      if (!isCurrent()) return;
      if (cardLayoutPrecedence.shouldApplyPersisted()) setCardLayout(nextLayout);
      setSummaries(nextLoad.summaries);
      setTodayChecklistTasks(nextLoad.todayChecklistTasks);
      setTodayPendingTaskCount(nextLoad.todayPendingTaskCount);
      setTodayHabits(nextLoad.todayHabits);
      setFocusMinutesToday(nextLoad.focusMinutesToday);
      setFocusSessionsToday(nextLoad.focusSessionsToday);
      setFocusTimerActive(nextLoad.focusTimerActive);
      setFocusTimerPaused(nextLoad.focusTimerPaused);
      setMacros(nextLoad.macros);
      setPresence(nextLoad.presence);
      setLoadError(null);
    } catch (err) {
      if (!isCurrent()) return;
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

  const tasksTotalForToday = todayPendingTaskCount + summaries.todos.completedTodayCount;
  const completedActions = summaries.todos.completedTodayCount + summaries.habits.completedToday;
  const totalActions = tasksTotalForToday + summaries.habits.scheduledToday;

  const showFocus = cardLayout.includes('focus');
  const showWorkout = cardLayout.includes('workout');
  const showNutrition = cardLayout.includes('calories');
  const showProgress = cardLayout.includes('progress');

  const headerActions = (
    <View style={styles.headerActionGroup}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isCustomizing ? 'Done customizing' : 'Customize dashboard'}
        accessibilityState={{ selected: isCustomizing }}
        onPress={() => setIsCustomizing((prev) => !prev)}
        style={({ pressed }) => [
          styles.customizeButton,
          {
            backgroundColor: isCustomizing ? MODULE_TILES.today.tile : tokens.surface,
            borderColor: isCustomizing ? MODULE_TILES.today.tile : tokens.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <MaterialIcons
          name={isCustomizing ? 'check' : 'tune'}
          size={18}
          color={isCustomizing ? MODULE_TILES.today.ink : tokens.text}
        />
      </Pressable>
      <SupportingHeaderActions
        primaryAction={{
          label: 'Add',
          onPress: openQuickCapture,
          backgroundColor: MODULE_TILES.habits.tile,
          inkColor: MODULE_TILES.habits.ink,
          accessibilityLabel: 'Quick capture',
        }}
      />
    </View>
  );

  const primarySectionOrder = cardLayout.filter(
    (id): id is 'todos' | 'habits' => id === 'todos' || id === 'habits',
  );
  const secondarySectionOrder = cardLayout.filter(
    (id): id is 'focus' | 'workout' | 'calories' | 'progress' =>
      id === 'focus' || id === 'workout' || id === 'calories' || id === 'progress',
  );

  const primaryColumn = (
    <View style={styles.columnStack}>
      <TodayMomentumHero
        xpToday={snapshot?.xpToday ?? 0}
        completedActions={completedActions}
        totalActions={totalActions}
        streakDays={snapshot?.streak.current ?? 0}
      />

      {primarySectionOrder.map((cardId) => {
        if (cardId === 'todos') {
          return (
            <TodayTodoSection
              key="todos"
              tasks={todayChecklistTasks}
              completedCount={summaries.todos.completedTodayCount}
              totalCount={tasksTotalForToday}
              pendingCount={summaries.todos.pendingCount}
              todayKey={todayKey}
              onToggleTodo={(todo) => {
                void handleChecklistToggleTodo(todo);
              }}
              onOpenTodos={() => setActiveSection('todos')}
            />
          );
        }
        return (
          <TodayHabitsGrid
            key="habits"
            habits={todayHabits}
            completedCount={summaries.habits.completedToday}
            scheduledCount={summaries.habits.scheduledToday}
            onIncrementHabit={(habit) => {
              void handleChecklistIncrementHabit(habit);
            }}
            onOpenHabit={openHabit}
            onOpenHabits={() => setActiveSection('habits')}
          />
        );
      })}
    </View>
  );

  const secondaryColumn = (
    <View style={styles.columnStack}>
      <TodayActivitiesRail
        activityOrder={secondarySectionOrder}
        showFocus={showFocus}
        showWorkout={showWorkout}
        showNutrition={showNutrition}
        showProgress={showProgress}
        focusMinutesToday={focusMinutesToday}
        focusSessionsToday={focusSessionsToday}
        focusMinutesWeek={summaries.focus.focusMinutes}
        focusTimerActive={focusTimerActive}
        focusTimerPaused={focusTimerPaused}
        workout={summaries.workout}
        calories={summaries.calories}
        macros={macros}
        level={snapshot?.level ?? null}
        week={snapshot?.week ?? []}
        todayKey={todayKey}
        onOpenFocus={() => setActiveSection('pomodoro')}
        onOpenWorkout={() => setActiveSection('workout')}
        onOpenNutrition={() => setActiveSection('calories')}
        onOpenMomentum={() => setActiveDestination('momentum')}
      />

      {!isCustomizing && !hasAnyData ? (
        <EmptyStateCard
          accentColor={sectionAccents[POMODORO_SECTION_KEY].fill}
          title="Nothing tracked yet"
          description="Start with any feature and your Today workspace will fill in automatically."
        >
          <View style={styles.ctaRow}>
            {starterCtas.map((cta, index) => (
              <Button
                key={cta.label}
                label={cta.label}
                size="sm"
                variant={index === 0 ? 'primary' : 'secondary'}
                color={index === 0 ? sectionAccents[POMODORO_SECTION_KEY].fill : undefined}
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
  );

  return (
    <WorkspacePage
      scrollRef={scrollRef}
      moduleTag={todayHeading}
      moduleAccentColor={MODULE_TILES.today.tile}
      title="Make it count."
      subtitle={`${greeting} · Build a little more momentum today.`}
      headerActions={headerActions}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            void refresh();
          }}
          tintColor={MODULE_TILES.today.onTileFill}
          colors={[MODULE_TILES.today.onTileFill]}
        />
      }
    >
      {isCustomizing ? (
        <View style={styles.customizeWrap}>
          <CustomizeCardsPanel layout={cardLayout} onChange={handleLayoutChange} />
        </View>
      ) : null}

      {isLoading && !isRefreshing ? (
        <View style={styles.loadingStack}>
          <SkeletonBlock height={156} radius={radius.lg} />
          <SkeletonBlock height={172} radius={radius.lg} />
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
      ) : (
        <TwoColumnGrid primary={primaryColumn} secondary={secondaryColumn} />
      )}
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customizeButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customizeWrap: {
    marginBottom: spacing.md,
  },
  columnStack: {
    gap: spacing.lg,
  },
  loadingStack: {
    gap: spacing.lg,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
