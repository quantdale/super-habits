import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import type { Todo } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { Text } from '@/core/ui/Text';

export type TodayTodoSectionProps = {
  tasks: Todo[];
  completedCount: number;
  totalCount: number;
  pendingCount?: number;
  todayKey: string;
  onToggleTodo: (todo: Todo) => void;
  onOpenTodos: () => void;
};

function resolveTaskTag(todo: Todo, todayKey: string): { label: string; dotColor: string } {
  if (todo.completed === 1) {
    return { label: 'Done', dotColor: MODULE_TILES.habits.tile };
  }
  if (todo.due_date && todo.due_date < todayKey) {
    return { label: 'Overdue', dotColor: MODULE_TILES.workout.tile };
  }
  if (todo.priority === 'urgent') {
    return { label: 'Urgent', dotColor: MODULE_TILES.workout.tile };
  }
  if (todo.recurrence === 'daily') {
    return { label: 'Daily', dotColor: MODULE_TILES.focus.tile };
  }
  if (todo.priority === 'low') {
    return { label: 'Low priority', dotColor: MODULE_TILES.nutrition.tile };
  }
  return { label: 'Task', dotColor: MODULE_TILES.todos.tile };
}

function formatDueMeta(todo: Todo, todayKey: string): string {
  if (!todo.due_date) return '';
  if (todo.due_date === todayKey) return 'Today';
  if (todo.due_date < todayKey) return 'Overdue';
  const parsed = new Date(`${todo.due_date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return todo.due_date;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed);
}

/**
 * Compact directly actionable To Do checklist card on the Today screen.
 */
export function TodayTodoSection({
  tasks,
  completedCount,
  totalCount,
  pendingCount,
  todayKey,
  onToggleTodo,
  onOpenTodos,
}: TodayTodoSectionProps) {
  const { tokens } = useAppTheme();
  const visibleTasks = tasks.slice(0, 5);
  const counterLabel = totalCount > 0 ? `${completedCount}/${totalCount} done` : 'View all';
  const openLabel =
    pendingCount != null && pendingCount > 0
      ? `Open To Do. ${pendingCount} pending.`
      : 'Open To Do';

  return (
    <View
      className="rounded-[20px] border px-[18px] py-4"
      style={{
        backgroundColor: tokens.surface,
        borderColor: tokens.border,
      }}
    >
      <View className="flex-row items-center justify-between mb-2">
        <Text variant="titleMd" className="font-extrabold" style={{ color: tokens.text }}>
          To Do
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={openLabel}
          onPress={onOpenTodos}
          hitSlop={8}
          className="min-h-[44px] flex-row items-center gap-0.5 py-0.5 active:opacity-70"
        >
          <Text variant="caption" tone="muted" className="font-bold tabular-nums">
            {counterLabel}
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={tokens.textMuted} />
        </Pressable>
      </View>

      {visibleTasks.length === 0 ? (
        <View className="flex-row items-center justify-between gap-3 py-2">
          <Text variant="bodyMd" tone="muted" className="flex-1">
            No tasks scheduled for today.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add task in To Do"
            onPress={onOpenTodos}
            className="min-h-[44px] flex-row items-center gap-1 rounded-full px-4 py-2 active:opacity-85"
            style={{ backgroundColor: MODULE_TILES.todos.tile }}
          >
            <MaterialIcons name="add" size={15} color={MODULE_TILES.todos.ink} />
            <Text
              variant="caption"
              className="font-extrabold"
              style={{ color: MODULE_TILES.todos.ink }}
            >
              Add task
            </Text>
          </Pressable>
        </View>
      ) : (
        <View>
          {visibleTasks.map((todo, index) => {
            const isDone = todo.completed === 1;
            const tag = resolveTaskTag(todo, todayKey);
            const dueMeta = formatDueMeta(todo, todayKey);
            const showDivider = index < visibleTasks.length - 1;

            return (
              <View
                key={todo.id}
                className="flex-row items-center gap-3 py-[11px]"
                style={
                  showDivider
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: tokens.border,
                      }
                    : undefined
                }
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={
                    isDone ? `Mark incomplete: ${todo.title}` : `Complete ${todo.title}`
                  }
                  onPress={() => onToggleTodo(todo)}
                  className="-m-2.5 h-11 w-11 shrink-0 items-center justify-center"
                >
                  <View
                    className="h-6 w-6 items-center justify-center rounded-full border-[1.5px]"
                    style={
                      isDone
                        ? {
                            backgroundColor: MODULE_TILES.habits.tile,
                            borderColor: MODULE_TILES.habits.tile,
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: tokens.borderStrong,
                          }
                    }
                  >
                    {isDone ? (
                      <MaterialIcons name="check" size={15} color={MODULE_TILES.habits.ink} />
                    ) : null}
                  </View>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open task ${todo.title} in To Do`}
                  onPress={onOpenTodos}
                  className="min-h-[44px] min-w-0 flex-1 justify-center gap-0.5"
                >
                  <Text
                    variant="bodyMd"
                    numberOfLines={1}
                    className={isDone ? 'font-bold line-through' : 'font-bold'}
                    style={{
                      color: isDone ? tokens.textMuted : tokens.text,
                    }}
                  >
                    {todo.title}
                  </Text>
                  <View className="flex-row items-center gap-1.5">
                    <View
                      className="w-[7px] h-[7px] rounded-full"
                      style={{ backgroundColor: tag.dotColor }}
                    />
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {tag.label}
                    </Text>
                  </View>
                </Pressable>

                {dueMeta ? (
                  <Text
                    variant="caption"
                    tone="muted"
                    className="font-semibold shrink-0"
                    numberOfLines={1}
                  >
                    {dueMeta}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
