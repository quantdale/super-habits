import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { POMODORO_SECTION_KEY } from '@/constants/sectionColors';
import type { Habit, Todo } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { readableAccent } from '@/core/theme/contrast';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { Button } from '@/core/ui/Button';
import { Text } from '@/core/ui/Text';
import type { WorkoutTodayState } from './overview.domain';

export type TodayChecklistHabit = {
  habit: Habit;
  count: number;
  target: number;
  completed: boolean;
};

type TodayChecklistCardProps = {
  todayTasks: Todo[];
  todayHabits: TodayChecklistHabit[];
  focusTimerActive: boolean;
  focusTimerPaused: boolean;
  workoutState: WorkoutTodayState | undefined;
  plannedWorkoutName: string | null;
  hasWorkoutRoutines: boolean;
  onToggleTodo: (todo: Todo) => void;
  onIncrementHabit: (habit: Habit) => void;
  onOpenFocus: () => void;
  onOpenWorkout: () => void;
  onOpenTodos: () => void;
  onOpenHabits: () => void;
};

/**
 * Actionable-checklist-first card for Today (M2 Refero lock: 70% Brilliant /
 * 30% Duolingo). Surfaces due/overdue tasks, today's scheduled habits with
 * direct check-off, active Focus banner, and scheduled workout CTA above the
 * fold without static quest paths or nested card stacks.
 */
export function TodayChecklistCard({
  todayTasks,
  todayHabits,
  focusTimerActive,
  focusTimerPaused,
  workoutState,
  plannedWorkoutName,
  hasWorkoutRoutines,
  onToggleTodo,
  onIncrementHabit,
  onOpenFocus,
  onOpenWorkout,
  onOpenTodos,
  onOpenHabits,
}: TodayChecklistCardProps) {
  const { tokens, sectionAccents } = useAppTheme();
  const visibleTasks = todayTasks.slice(0, 5);
  const visibleHabits = todayHabits.slice(0, 6);
  const showWorkoutRow =
    workoutState === 'resumable' ||
    workoutState === 'planned' ||
    workoutState === 'completed' ||
    hasWorkoutRoutines;

  if (
    !focusTimerActive &&
    visibleTasks.length === 0 &&
    visibleHabits.length === 0 &&
    !showWorkoutRow
  ) {
    return null;
  }

  return (
    <View
      style={{
        backgroundColor: tokens.surface,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: tokens.border,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}
      >
        <Text variant="titleMd" style={{ color: tokens.text }}>
          Today&apos;s checklist
        </Text>
        <Text variant="caption" tone="muted">
          {visibleTasks.length + visibleHabits.filter((item) => !item.completed).length} to go
        </Text>
      </View>

      {focusTimerActive ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            focusTimerPaused ? 'Resume paused focus session' : 'Open active focus session'
          }
          onPress={onOpenFocus}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
            minHeight: size.touchTargetMin,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: sectionAccents[POMODORO_SECTION_KEY].tint,
            borderWidth: 1.5,
            borderColor: sectionAccents[POMODORO_SECTION_KEY].fill,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
            <MaterialIcons
              name={focusTimerPaused ? 'pause-circle-filled' : 'timer'}
              size={20}
              color={sectionAccents[POMODORO_SECTION_KEY].text}
            />
            <Text
              variant="bodyMd"
              style={{ color: tokens.text, fontWeight: '700', flex: 1 }}
              numberOfLines={1}
            >
              {focusTimerPaused ? 'Focus session paused' : 'Focus session running'}
            </Text>
          </View>
          <Text
            variant="label"
            style={{ color: sectionAccents[POMODORO_SECTION_KEY].text, fontWeight: '800' }}
          >
            Open
          </Text>
        </Pressable>
      ) : null}

      {visibleTasks.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text variant="label" style={{ color: sectionAccents.todos.text }}>
              Tasks
            </Text>
            {todayTasks.length > visibleTasks.length ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all tasks"
                onPress={onOpenTodos}
                hitSlop={8}
              >
                <Text variant="caption" style={{ color: sectionAccents.todos.text }}>
                  See all ({todayTasks.length})
                </Text>
              </Pressable>
            ) : null}
          </View>
          {visibleTasks.map((todo) => (
            <Pressable
              key={todo.id}
              accessibilityRole="checkbox"
              accessibilityLabel={`Complete ${todo.title}`}
              accessibilityState={{ checked: todo.completed === 1 }}
              onPress={() => onToggleTodo(todo)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                minHeight: size.touchTargetMin,
                paddingVertical: spacing.xs,
                borderBottomWidth: 1,
                borderBottomColor: tokens.border,
              }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: sectionAccents.todos.fill,
                  backgroundColor: todo.completed === 1 ? sectionAccents.todos.fill : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {todo.completed === 1 ? (
                  <MaterialIcons name="check" size={15} color={tokens.onSolid} />
                ) : null}
              </View>
              <Text
                variant="bodyMd"
                style={{
                  flex: 1,
                  color: tokens.text,
                  textDecorationLine: todo.completed === 1 ? 'line-through' : 'none',
                }}
                numberOfLines={2}
              >
                {todo.title}
              </Text>
              {todo.priority === 'urgent' ? (
                <Text
                  variant="caption"
                  style={{
                    color: readableAccent(tokens.dangerText, tokens.surface, 4.5),
                    fontWeight: '700',
                  }}
                >
                  Urgent
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {visibleHabits.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text variant="label" style={{ color: sectionAccents.habits.text }}>
              Habits
            </Text>
            {todayHabits.length > visibleHabits.length ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all habits"
                onPress={onOpenHabits}
                hitSlop={8}
              >
                <Text variant="caption" style={{ color: sectionAccents.habits.text }}>
                  See all ({todayHabits.length})
                </Text>
              </Pressable>
            ) : null}
          </View>
          {visibleHabits.map(({ habit, count, target, completed }) => {
            const unitSuffix = habit.unit ? ` ${habit.unit}` : '';
            const countLabel =
              target > 1 ? `${count}/${target}${unitSuffix}` : completed ? 'Done' : 'Tap';
            return (
              <Pressable
                key={habit.id}
                accessibilityRole="button"
                accessibilityLabel={
                  completed
                    ? `${habit.name} completed today`
                    : `Check in ${habit.name} (${count} of ${target}${unitSuffix})`
                }
                onPress={() => onIncrementHabit(habit)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  minHeight: size.touchTargetMin,
                  paddingVertical: spacing.xs,
                  borderBottomWidth: 1,
                  borderBottomColor: tokens.border,
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: sectionAccents.habits.fill,
                    backgroundColor: completed ? sectionAccents.habits.fill : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {completed ? (
                    <MaterialIcons name="check" size={15} color={tokens.onSolid} />
                  ) : (
                    <MaterialIcons name="add" size={15} color={sectionAccents.habits.text} />
                  )}
                </View>
                <Text
                  variant="bodyMd"
                  style={{
                    flex: 1,
                    color: completed ? tokens.textMuted : tokens.text,
                    fontWeight: completed ? '500' : '700',
                  }}
                  numberOfLines={1}
                >
                  {habit.name}
                </Text>
                <Text
                  variant="caption"
                  style={{
                    color: completed ? sectionAccents.habits.text : tokens.textMuted,
                    fontWeight: '700',
                  }}
                >
                  {countLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {showWorkoutRow ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
            paddingTop: spacing.xs,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label" style={{ color: sectionAccents.workout.text }}>
              Workout
            </Text>
            <Text variant="bodyMd" style={{ color: tokens.text }} numberOfLines={1}>
              {workoutState === 'resumable'
                ? 'Active workout in progress'
                : workoutState === 'completed'
                  ? 'Workout completed today'
                  : plannedWorkoutName
                    ? `Planned: ${plannedWorkoutName}`
                    : 'Ready for a session'}
            </Text>
          </View>
          <Button
            label={
              workoutState === 'resumable'
                ? 'Resume'
                : workoutState === 'completed'
                  ? 'View'
                  : 'Start'
            }
            size="sm"
            variant={workoutState === 'completed' ? 'secondary' : 'primary'}
            color={sectionAccents.workout.fill}
            onPress={onOpenWorkout}
          />
        </View>
      ) : null}
    </View>
  );
}
