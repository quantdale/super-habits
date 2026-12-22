import type { Habit, Todo } from '@/core/db/types';
import { getHabitTargetForDate, habitCreationDateKey } from '@/features/habits/habits.domain';
import { addLocalDays, dateKeyToLocalDate, toDateKey } from '@/lib/time';

export function habitTarget(habit: Habit, todayKey: string) {
  return Math.max(
    1,
    getHabitTargetForDate(
      habit.rule_history,
      todayKey,
      habit.target_per_day,
      habitCreationDateKey(habit.created_at),
    ),
  );
}

/** Only the store's actionable, scheduled habits belong in the daily checklist. */
export function dailyHabits(dueHabits: Habit[], counts: Record<string, number>, todayKey: string) {
  const pending: Habit[] = [];
  const completed: Habit[] = [];
  for (const habit of dueHabits) {
    const done = (counts[habit.id] ?? 0) >= habitTarget(habit, todayKey);
    (done ? completed : pending).push(habit);
  }
  return { pending, completed };
}

/** Local calendar day a task was completed; mirrors the store's `todosDoneToday`. */
function completionDay(todo: Todo) {
  const at = todo.completed_at ? new Date(todo.completed_at) : null;
  return at && !Number.isNaN(at.getTime()) ? toDateKey(at) : todo.due_date;
}

/** Open undated, overdue and due-today tasks, plus tasks completed on the local day. */
export function dailyTasks(todos: Todo[], todayKey: string) {
  const pending: Todo[] = [];
  const completed: Todo[] = [];
  for (const todo of todos) {
    if (todo.completed) {
      if (completionDay(todo) === todayKey) completed.push(todo);
    } else if (!todo.due_date || todo.due_date <= todayKey) pending.push(todo);
  }
  return { pending, completed };
}

/**
 * How loudly finishing one item is marked. The whole day gets the full celebration once;
 * everything smaller stays a message that does not interrupt the work that is left.
 */
export function finishMoment({
  kind,
  habitsLeft,
  tasksLeft,
  incomplete,
  celebrated,
}: {
  kind: 'habit' | 'task';
  /** Unfinished work after this item. */
  habitsLeft: number;
  tasksLeft: number;
  /** A failed read cannot prove that nothing is left. */
  incomplete: boolean;
  /** The day was already celebrated, for example before an undo. */
  celebrated: boolean;
}): 'celebrate' | 'day' | 'habits' | 'item' {
  if (incomplete) return 'item';
  if (habitsLeft + tasksLeft === 0) return celebrated ? 'day' : 'celebrate';
  return kind === 'habit' && habitsLeft === 0 ? 'habits' : 'item';
}

/** Human due text for an open task. Today and undated tasks need no label. */
export function dueLabel(dueDate: string | null, todayKey: string) {
  if (!dueDate || dueDate === todayKey) return null;
  const day = dateKeyToLocalDate(dueDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(dueDate.slice(0, 4) === todayKey.slice(0, 4) ? {} : { year: 'numeric' }),
  });
  if (dueDate < todayKey) return `Overdue since ${day}`;
  return dueDate === addLocalDays(todayKey, 1) ? 'Due tomorrow' : `Due ${day}`;
}
