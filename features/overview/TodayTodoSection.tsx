import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { MODULE_TILES } from '@/constants/sectionColors';
import type { Todo } from '@/core/db/types';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { Text } from '@/core/ui/Text';

export type TodayTodoSectionProps = {
  tasks: Todo[];
  completedCount: number;
  totalCount: number;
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
  todayKey,
  onToggleTodo,
  onOpenTodos,
}: TodayTodoSectionProps) {
  const { tokens } = useAppTheme();
  const visibleTasks = tasks.slice(0, 5);
  const counterLabel = totalCount > 0 ? `${completedCount}/${totalCount} done` : 'View all';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tokens.surface,
          borderColor: tokens.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text variant="titleMd" style={{ color: tokens.text, fontWeight: '800' }}>
          To Do
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open To Do"
          onPress={onOpenTodos}
          hitSlop={8}
          style={({ pressed }) => [styles.headerLink, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text variant="caption" tone="muted" style={styles.headerLinkText}>
            {counterLabel}
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={tokens.textMuted} />
        </Pressable>
      </View>

      {visibleTasks.length === 0 ? (
        <View style={styles.emptyRow}>
          <Text variant="bodyMd" tone="muted" style={{ flex: 1 }}>
            No tasks scheduled for today.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add task in To Do"
            onPress={onOpenTodos}
            style={({ pressed }) => [
              styles.emptyCta,
              {
                backgroundColor: MODULE_TILES.todos.tile,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <MaterialIcons name="add" size={15} color={MODULE_TILES.todos.ink} />
            <Text variant="caption" style={{ color: MODULE_TILES.todos.ink, fontWeight: '800' }}>
              Add task
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.list}>
          {visibleTasks.map((todo, index) => {
            const isDone = todo.completed === 1;
            const tag = resolveTaskTag(todo, todayKey);
            const dueMeta = formatDueMeta(todo, todayKey);
            const showDivider = index < visibleTasks.length - 1;

            return (
              <View
                key={todo.id}
                style={[
                  styles.taskRow,
                  showDivider
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: tokens.border,
                      }
                    : null,
                ]}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={`${isDone ? 'Mark incomplete' : 'Complete task'}: ${todo.title}`}
                  onPress={() => onToggleTodo(todo)}
                  hitSlop={8}
                  style={[
                    styles.checkbox,
                    isDone
                      ? {
                          backgroundColor: MODULE_TILES.habits.tile,
                          borderColor: MODULE_TILES.habits.tile,
                        }
                      : {
                          backgroundColor: 'transparent',
                          borderColor: tokens.borderStrong,
                        },
                  ]}
                >
                  {isDone ? (
                    <MaterialIcons name="check" size={15} color={MODULE_TILES.habits.ink} />
                  ) : null}
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open task ${todo.title} in To Do`}
                  onPress={onOpenTodos}
                  style={styles.taskBody}
                >
                  <Text
                    variant="bodyMd"
                    numberOfLines={1}
                    style={[
                      styles.taskTitle,
                      {
                        color: isDone ? tokens.textMuted : tokens.text,
                        textDecorationLine: isDone ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {todo.title}
                  </Text>
                  <View style={styles.tagRow}>
                    <View style={[styles.tagDot, { backgroundColor: tag.dotColor }]} />
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {tag.label}
                    </Text>
                  </View>
                </Pressable>

                {dueMeta ? (
                  <Text variant="caption" tone="muted" style={styles.dueMeta} numberOfLines={1}>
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

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  headerLinkText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  list: {
    gap: 0,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  taskBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  taskTitle: {
    fontWeight: '700',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  dueMeta: {
    fontWeight: '600',
    flexShrink: 0,
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
});
