import { describe, expect, it } from 'vitest';
import type { Habit, Todo } from '@/core/db/types';
import {
  dailyHabits,
  dailyTasks,
  dueLabel,
  focusShortcut,
  habitTarget,
} from '@/reboot/screens/dailyChecklist';

const TODAY = '2026-12-22';

function habit(over: Partial<Habit>): Habit {
  return {
    id: 'habit_1',
    name: 'Drink water',
    target_per_day: 1,
    rule_history: null,
    created_at: '2026-12-01T02:00:00.000Z',
    ...over,
  } as Habit;
}

function todo(over: Partial<Todo>): Todo {
  return {
    id: 'todo_1',
    title: 'Pay rent',
    completed: 0,
    completed_at: null,
    due_date: null,
    ...over,
  } as Todo;
}

/** A timestamp at local noon, so the assertion holds in any test timezone. */
const noon = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12).toISOString();

describe('daily habit checklist', () => {
  it('counts a habit once, only when it reaches its target', () => {
    const water = habit({ id: 'habit_water', target_per_day: 3 });
    const read = habit({ id: 'habit_read' });
    const partial = dailyHabits([water, read], { habit_water: 2, habit_read: 1 }, TODAY);
    expect(partial.pending.map((h) => h.id)).toEqual(['habit_water']);
    expect(partial.completed.map((h) => h.id)).toEqual(['habit_read']);

    const full = dailyHabits([water, read], { habit_water: 4, habit_read: 1 }, TODAY);
    expect(full.pending).toEqual([]);
    expect(full.completed).toHaveLength(2);
  });

  it('treats a missing count as not started', () => {
    expect(habitTarget(habit({ target_per_day: 8 }), TODAY)).toBe(8);
    expect(dailyHabits([habit({})], {}, TODAY).pending).toHaveLength(1);
  });
});

describe('daily task checklist', () => {
  it('includes undated, overdue and due-today work but not future work', () => {
    const { pending } = dailyTasks(
      [
        todo({ id: 'undated' }),
        todo({ id: 'overdue', due_date: '2026-12-20' }),
        todo({ id: 'today', due_date: TODAY }),
        todo({ id: 'future', due_date: '2026-12-23' }),
      ],
      TODAY,
    );
    expect(pending.map((t) => t.id)).toEqual(['undated', 'overdue', 'today']);
  });

  it('counts completions by local completion day, not by due date', () => {
    const { pending, completed } = dailyTasks(
      [
        todo({
          id: 'late',
          completed: 1,
          completed_at: noon(2026, 12, 22),
          due_date: '2026-12-01',
        }),
        todo({ id: 'early', completed: 1, completed_at: noon(2026, 12, 21), due_date: TODAY }),
        todo({ id: 'legacy', completed: 1, completed_at: null, due_date: TODAY }),
        todo({ id: 'undatedLegacy', completed: 1, completed_at: null }),
      ],
      TODAY,
    );
    expect(pending).toEqual([]);
    expect(completed.map((t) => t.id)).toEqual(['late', 'legacy']);
  });
});

describe('dueLabel', () => {
  it('says nothing for undated or due-today tasks', () => {
    expect(dueLabel(null, TODAY)).toBeNull();
    expect(dueLabel(TODAY, TODAY)).toBeNull();
  });

  it('names overdue, tomorrow and later days, with a year only when it differs', () => {
    expect(dueLabel('2026-12-20', TODAY)).toBe('Overdue since Dec 20');
    expect(dueLabel('2026-12-23', TODAY)).toBe('Due tomorrow');
    expect(dueLabel('2026-12-24', TODAY)).toBe('Due Dec 24');
    expect(dueLabel('2027-01-04', TODAY)).toBe('Due Jan 4, 2027');
    expect(dueLabel('2027-01-01', '2026-12-31')).toBe('Due tomorrow');
  });
});

describe('the Focus button on Today', () => {
  const at = (phase: Parameters<typeof focusShortcut>[0]['phase'], elapsedSec = 0) =>
    focusShortcut({ phase, elapsedSec, durationMin: 40, defaultMinutes: 25 });

  it('offers to start only when no session can exist', () => {
    expect(at('idle')).toEqual({ label: 'Start 25m Focus', name: 'Start 25m Focus', starts: true });
    for (const phase of ['loading', 'error', 'running', 'paused'] as const) {
      expect(at(phase).starts).toBe(false);
      expect(at(phase).label).toContain('Open Focus');
      expect(at(phase).name).toContain('Open Focus');
    }
  });

  it('shows the time of a running session, and says when it runs over', () => {
    expect(at('running').label).toBe('Open Focus · 40 min left');
    expect(at('running', 2399).label).toBe('Open Focus · 1 min left');
    expect(at('running', 2400).label).toBe('Open Focus · time’s up');
    expect(at('running', 2400 + 185).label).toBe('Open Focus · 3 min over');
    expect(at('paused', 700).label).toBe('Paused · Open Focus');
  });

  it('keeps its spoken name still while the clock runs', () => {
    expect(at('running', 10).name).toBe(at('running', 2000).name);
    expect(at('running', 2400).name).toBe(at('running', 9000).name);
  });
});
