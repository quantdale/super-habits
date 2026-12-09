import { Text } from '@/core/ui/Text';
import React from 'react';
import { View, Pressable } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import type { Habit, Todo } from '@/core/db/types';
import type { SessionAssociation } from './pomodoro.sessionMeta';

export type HabitAssociation = {
  habitId: string;
  habitName: string;
};

type Props = {
  todos: Todo[];
  habits?: Habit[];
  selected: SessionAssociation | null;
  selectedHabit?: HabitAssociation | null;
  onSelect: (association: SessionAssociation | null) => void;
  onSelectHabit?: (habit: HabitAssociation | null) => void;
  onRetryLoad: () => void;
  loading: boolean;
};

const MAX_VISIBLE = 8;

/**
 * Pre-start picker: optionally attach an existing open todo or active habit to
 * the next focus session.
 */
export function TodoAssociationPicker({
  todos,
  habits = [],
  selected,
  selectedHabit = null,
  onSelect,
  onSelectHabit,
  onRetryLoad,
  loading,
}: Props) {
  const { tokens } = useAppTheme();
  const openTodos = todos.filter((t) => t.completed === 0).slice(0, MAX_VISIBLE);
  const activeHabits = habits
    .filter((h) => (h.status ?? 'active') === 'active')
    .slice(0, MAX_VISIBLE);

  if (loading) {
    return (
      <Text className="text-sm" style={{ color: tokens.textMuted }}>
        Loading todos…
      </Text>
    );
  }

  if (openTodos.length === 0 && activeHabits.length === 0) {
    return (
      <View className="gap-2">
        <Text className="text-sm" style={{ color: tokens.textMuted }}>
          No open todos or habits to link. Add one on the To Do or Habits tab.
        </Text>
        <View className="self-start">
          <Button label="Reload" variant="ghost" onPress={onRetryLoad} />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-2">
      {selected ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear linked todo"
          onPress={() => onSelect(null)}
          className="self-start rounded-full px-3 py-1"
          style={{ backgroundColor: tokens.surfaceElevated }}
        >
          <Text className="text-xs" style={{ color: tokens.textMuted }}>
            Linked task: {selected.todoTitle} ✕
          </Text>
        </Pressable>
      ) : null}
      {selectedHabit && onSelectHabit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear linked habit"
          onPress={() => onSelectHabit(null)}
          className="self-start rounded-full px-3 py-1"
          style={{ backgroundColor: tokens.surfaceElevated }}
        >
          <Text className="text-xs" style={{ color: tokens.textMuted }}>
            Linked habit: {selectedHabit.habitName} ✕
          </Text>
        </Pressable>
      ) : null}
      {openTodos.length > 0 ? (
        <View className="gap-2">
          <Text className="text-xs font-semibold uppercase" style={{ color: tokens.textMuted }}>
            Tasks
          </Text>
          {openTodos.map((todo) => {
            const isSelected = selected?.todoId === todo.id;
            return (
              <Pressable
                key={todo.id}
                accessibilityRole="button"
                accessibilityLabel={`Link todo ${todo.title}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect({ todoId: todo.id, todoTitle: todo.title })}
                className={`rounded-2xl border px-3 py-2 ${isSelected ? 'border-2' : ''}`}
                style={{
                  borderColor: isSelected ? tokens.accent : tokens.border,
                  backgroundColor: tokens.surfaceElevated,
                }}
              >
                <Text numberOfLines={1} className="text-sm" style={{ color: tokens.text }}>
                  {todo.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {activeHabits.length > 0 && onSelectHabit ? (
        <View className="mt-1 gap-2">
          <Text className="text-xs font-semibold uppercase" style={{ color: tokens.textMuted }}>
            Habits
          </Text>
          {activeHabits.map((habit) => {
            const isSelected = selectedHabit?.habitId === habit.id;
            return (
              <Pressable
                key={habit.id}
                accessibilityRole="button"
                accessibilityLabel={`Link habit ${habit.name}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelectHabit({ habitId: habit.id, habitName: habit.name })}
                className={`rounded-2xl border px-3 py-2 ${isSelected ? 'border-2' : ''}`}
                style={{
                  borderColor: isSelected ? tokens.accent : tokens.border,
                  backgroundColor: tokens.surfaceElevated,
                }}
              >
                <Text numberOfLines={1} className="text-sm" style={{ color: tokens.text }}>
                  {habit.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
