import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';

import { POMODORO_SECTION_KEY } from '@/constants/sectionColors';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { buildDateRangeOldestFirst, timestampToLocalDateKey, toDateKey } from '@/lib/time';
import { createPreferencePrecedenceGuard } from '@/lib/preferencePrecedence';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { SkeletonBlock } from '@/core/ui/SkeletonBlock';
import { spacing, layout, radius } from '@/core/theme/designTokens';

import { getDailyPlan } from '@/features/daily-plan/dailyPlan.data';
import { GamificationCard } from './cards/GamificationCard';
import { useGamification } from '@/features/gamification/gamificationContext';
import { ShellRewardChips } from '@/features/gamification/ShellRewardChips';
import { getMomentumGarden } from '@/features/momentum/momentum.data';
import { MomentumCard } from '@/features/momentum/MomentumCard';
import type { MomentumGardenModel } from '@/features/momentum/momentum.types';
import {
  getCalorieGoal,
  hasCalorieEntriesInRange,
  listCalorieEntries,
} from '@/features/calories/calories.data';
import { getAllHabitCompletionsForRange, listHabits } from '@/features/habits/habits.data';
import {
  getPomodoroActiveTimer,
  listPomodoroSessionsForDateRange,
} from '@/features/pomodoro/pomodoro.data';
import { listProjects } from '@/features/projects/projects.data';
import { listGoals } from '@/features/goals/goals.data';
import { listTodos } from '@/features/todos/todos.data';
import {
  getWorkoutSessionDraft,
  listRoutines,
  listWorkoutLogsForRange,
  resolveWorkoutScheduleForDate,
} from '@/features/workout/workout.data';

import { CaloriesCard } from './cards/CaloriesCard';
import { FocusCard } from './cards/FocusCard';
import { GoalsCard } from './cards/GoalsCard';
import { HabitsCard } from './cards/HabitsCard';
import { ProjectsCard } from './cards/ProjectsCard';
import { TodosCard } from './cards/TodosCard';
import { TodayPlanCard } from './cards/TodayPlanCard';
import { WorkoutCard } from './cards/WorkoutCard';
import { CustomizeCardsPanel } from './CustomizeCardsPanel';
import { FirstRunOnboardingCard } from './FirstRunOnboardingCard';
import { NextBestActionHero } from './NextBestActionHero';
import { TodayPath } from './TodayPath';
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
  shapeGoalsSummary,
  shapeHabitsSummary,
  shapePlanProgressSummary,
  shapeProjectsSummary,
  shapeTodosSummary,
  shapeWorkoutSummary,
  type CaloriesSummary,
  type DashboardDataPresence,
  type EmptyStateCta,
  type FocusWeekSummary,
  type GoalsSummary,
  type HabitsSummary,
  type NextBestAction,
  type OverviewCardId,
  type PlanProgressSummary,
  type ProjectsSummary,
  type TodosSummary,
  type WorkoutSummary,
} from './overview.domain';

type OverviewSummaries = {
  plan: PlanProgressSummary;
  todos: TodosSummary;
  habits: HabitsSummary;
  focus: FocusWeekSummary;
  workout: WorkoutSummary;
  calories: CaloriesSummary;
  projects: ProjectsSummary;
  goals: GoalsSummary;
};

const EMPTY_SUMMARIES: OverviewSummaries = {
  plan: {
    hasPlan: false,
    status: null,
    intention: null,
    totalPriorities: 0,
    completedPriorities: 0,
  },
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
  projects: { activeCount: 0, preview: [] },
  goals: { activeCount: 0, averageProgress: 0, preview: [] },
};

type OverviewLoadResult = {
  summaries: OverviewSummaries;
  nextBestAction: NextBestAction | null;
  /** Raw dataset presence for the zero-data gate (see hasTrackedDashboardData). */
  presence: Omit<DashboardDataPresence, 'workoutTodayState' | 'momentumActiveDays'>;
};

async function loadSummaries(): Promise<OverviewLoadResult> {
  const today = toDateKey();
  const weekKeys = buildDateRangeOldestFirst(7);
  const weekStart = weekKeys[0];

  const [
    todos,
    plan,
    habits,
    completionsToday,
    weekSessions,
    weekLogs,
    routines,
    calorieEntries,
    calorieGoal,
    weekCalorieEntriesInUse,
    projects,
    goals,
    focusTimerIntent,
    todayWorkoutSchedule,
    workoutDraft,
  ] = await Promise.all([
    listTodos(),
    getDailyPlan(today),
    listHabits(),
    getAllHabitCompletionsForRange(today, today),
    listPomodoroSessionsForDateRange(weekStart, today),
    listWorkoutLogsForRange(weekStart, today),
    listRoutines(),
    listCalorieEntries(today),
    getCalorieGoal(),
    // Only the boolean is consumed downstream — an existence probe avoids
    // materializing a full week of entry rows on every dashboard refresh.
    hasCalorieEntriesInRange(weekStart, today),
    listProjects(),
    listGoals(),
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
    plan: shapePlanProgressSummary(plan, todos),
    todos: shapeTodosSummary(todos, today),
    habits: shapeHabitsSummary(habits, completionsToday, today),
    focus: shapeFocusWeekSummary(weekSessions, weekKeys),
    workout: shapeWorkoutSummary(weekLogs, routineNames, weekKeys, {
      state: todayWorkoutState,
      plannedWorkoutName,
    }),
    calories: shapeCaloriesSummary(calorieEntries, calorieGoal.calories),
    projects: shapeProjectsSummary(projects),
    goals: shapeGoalsSummary(goals),
  };

  // A persisted timer intent only counts as running/pausable when it belongs
  // to today; stale intents from previous days are ignored.
  const focusTimerActive =
    focusTimerIntent !== null &&
    !Number.isNaN(new Date(focusTimerIntent.startedAtIso).getTime()) &&
    timestampToLocalDateKey(focusTimerIntent.startedAtIso) === today;

  return {
    summaries,
    presence: {
      todosTotal: todos.length,
      habitsTotal: habits.length,
      routinesTotal: routines.length,
      projectsActive: projects.length,
      goalsActive: goals.length,
      hasPlan: plan !== null,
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
  const { openPlanningHub, setActiveSection, openSettings, openWeeklyReview } = useAppNavigation();
  const dayGeneration = useDayRolloverGeneration();
  const { tokens, sectionAccents } = useAppTheme();
  // P11: Today's path presents the existing daily quests (same snapshot and
  // order as the QuestRow cards on the Level & Streaks card). Presentation
  // only — the quest data and behavior stay in the gamification layer.
  const { snapshot: gamificationSnapshot } = useGamification();

  const [cardLayout, setCardLayout] = useState<OverviewCardId[]>([]);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<OverviewSummaries>(EMPTY_SUMMARIES);
  const [presence, setPresence] = useState<OverviewLoadResult['presence'] | null>(null);
  const [nextBestAction, setNextBestAction] = useState<NextBestAction | null>(null);
  const [momentum, setMomentum] = useState<MomentumGardenModel | null>(null);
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
      setPresence(nextLoad.presence);
      setNextBestAction(nextLoad.nextBestAction);
      setLoadError(null);

      // The Garden is a derived read model. Load it after the compact
      // dashboard facts so a bounded history query can never delay the
      // day-oriented shell or block switching into another section.
      void getMomentumGarden({ todayKey: toDateKey(), days: 1 })
        .then((nextMomentum) => {
          if (isCurrent()) setMomentum(nextMomentum);
        })
        .catch((err) => {
          if (isCurrent()) console.error('[OverviewScreen] momentum refresh failed', err);
        });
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
        case 'plan':
          return <TodayPlanCard summary={summaries.plan} loading={isLoading} />;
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
        case 'projects':
          return <ProjectsCard summary={summaries.projects} loading={isLoading} />;
        case 'goals':
          return <GoalsCard summary={summaries.goals} loading={isLoading} />;
      }
    },
    [isLoading, summaries],
  );

  const greeting = getGreeting(new Date().getHours());
  const todayHeading = formatTodayHeading(new Date());
  const todayKey = toDateKey();
  // F9 zero-data gate: ANY tracked work — including completed tasks, paused
  // habits, saved routines, and history outside today — counts as real data, so
  // the first-run panel can never appear over a tracked (or fully finished)
  // dashboard. `presence` is null only before the first successful load, which
  // is exactly when these surfaces must stay hidden anyway.
  const hasAnyData =
    presence !== null &&
    hasTrackedDashboardData({
      ...presence,
      workoutTodayState: summaries.workout.todayState,
      momentumActiveDays: momentum?.activeDays ?? 0,
    });
  // Guided starter: primary CTA from the existing chain plus up to two
  // follow-up options (rendered only in the zero-data panel below).
  const starterCtas = listEmptyStateCtas(summaries);
  const openCtaDestination = useCallback(
    (cta: EmptyStateCta) => {
      if (cta.destination.kind === 'planning') {
        openPlanningHub(cta.destination.view);
      } else {
        setActiveSection(cta.destination.section);
      }
    },
    [openPlanningHub, setActiveSection],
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
                {/* P10 (§7 Shell): Streak + XP chips live in the Today header —
                    inline at ≥600, their own row under the title below it. */}
                {isNarrowHeader ? null : <ShellRewardChips />}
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

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Plan today"
              onPress={() => openPlanningHub('today')}
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                minHeight: 44,
                paddingHorizontal: spacing.lg,
                borderRadius: radius.full,
                backgroundColor: tokens.chipBackground,
                borderWidth: 1.5,
                borderColor: tokens.chipBorder,
              }}
            >
              <MaterialIcons name="event-note" size={18} color={tokens.primary} />
              <Text variant="label" style={{ color: tokens.primary, fontSize: 14 }}>
                Plan today
              </Text>
            </Pressable>
          </View>

          {isCustomizing ? (
            <View className="mt-5">
              <CustomizeCardsPanel layout={cardLayout} onChange={handleLayoutChange} />
            </View>
          ) : null}

          {/* Pinned daily orientation: Next Best Action hero + Today progress
              strip. Always rendered regardless of customization — they are
              NOT part of the removable card registry. The Momentum Garden is
              demoted below the operational core (W5: defect SUR-01). */}
          {!isLoading && !loadError ? (
            <View className="mt-5 gap-4">
              {nextBestAction ? <NextBestActionHero action={nextBestAction} /> : null}
              <TodayPath
                quests={gamificationSnapshot?.quests ?? []}
                plan={summaries.plan}
                hasGarden={(momentum?.activeDays ?? 0) > 0}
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
          ) : (
            <View className="mt-5 gap-4">
              {isWideLayout ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: spacing.xl,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: spacing.md }}>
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
                  </View>
                  {/* Secondary reflection column (W5 SUR-02): lower-priority
                      context beside the operational core, never above it. */}
                  <View style={{ width: 300, flexShrink: 0, gap: spacing.md }}>
                    {momentum ? (
                      <MomentumCard
                        model={momentum}
                        onViewGarden={() => openPlanningHub('progress')}
                      />
                    ) : null}
                    <WeeklyReviewPromptCard onPress={openWeeklyReview} />
                  </View>
                </View>
              ) : (
                <>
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
                  {/* Garden demoted below the operational core on phone
                      (W5: defect SUR-01). */}
                  {momentum ? (
                    <MomentumCard
                      model={momentum}
                      onViewGarden={() => openPlanningHub('progress')}
                    />
                  ) : null}
                </>
              )}
              {/* Lightweight first-run onboarding (docs/ui-ux/03-feature-
                  blueprints.md §13): an ordinary card at the very bottom —
                  never a modal, hidden once completed/skipped or once real
                  data exists. */}
              {/* Lightweight first-run onboarding (docs/ui-ux/03-feature-
                  blueprints.md §13): an ordinary card at the very bottom —
                  never a modal, hidden once completed/skipped or once real
                  data exists. */}
              {!isCustomizing ? (
                <FirstRunOnboardingCard
                  hasAnyData={hasAnyData}
                  onDataChanged={() => {
                    void refresh();
                  }}
                />
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * Quiet reflection prompt for the wide-layout secondary column (W5 SUR-02):
 * one line of context and one action — never a second hero competing with
 * UP NEXT.
 */
function WeeklyReviewPromptCard({ onPress }: { onPress: () => void }) {
  return (
    <Card>
      <Text variant="titleMd">Weekly review</Text>
      <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
        Reflect on the finished week and carry priorities forward.
      </Text>
      <View style={{ marginTop: spacing.md }}>
        <Button label="Open weekly review" variant="secondary" onPress={onPress} />
      </View>
    </Card>
  );
}
