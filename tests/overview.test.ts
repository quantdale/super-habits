import { describe, expect, it } from 'vitest';

import {
  DEFAULT_CARD_LAYOUT,
  OVERVIEW_CARD_IDS,
  getGreeting,
  hasTrackedDashboardData,
  isActiveHabit,
  moveCard,
  parseCardLayout,
  serializeCardLayout,
  shapeCaloriesSummary,
  shapeFocusWeekSummary,
  shapeGoalsSummary,
  shapeHabitsSummary,
  shapePlanProgressSummary,
  shapeProjectsSummary,
  shapeTodosSummary,
  shapeWorkoutSummary,
  toggleCardVisibility,
  type OverviewCardId,
} from '@/features/overview/overview.domain';
import type { DailyPlan } from '@/core/db/types';
import type { Todo } from '@/features/todos/types';

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: 'todo_1',
    title: 'Task',
    notes: null,
    completed: 0,
    due_date: null,
    priority: 'normal',
    sort_order: 0,
    recurrence: null,
    recurrence_id: null,
    project_id: null,
    goal_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

describe('card layout persistence helpers', () => {
  it('returns the default layout for empty/null input', () => {
    expect(parseCardLayout(null)).toEqual(DEFAULT_CARD_LAYOUT);
    expect(parseCardLayout(undefined)).toEqual(DEFAULT_CARD_LAYOUT);
    expect(parseCardLayout('')).toEqual(DEFAULT_CARD_LAYOUT);
    expect(parseCardLayout('not json')).toEqual(DEFAULT_CARD_LAYOUT);
    expect(parseCardLayout('{"a":1}')).toEqual(DEFAULT_CARD_LAYOUT);
  });

  it('parses a valid layout and drops unknown ids and duplicates', () => {
    const raw = JSON.stringify(['todos', 'bogus', 'habits', 'todos']);
    expect(parseCardLayout(raw)).toEqual<OverviewCardId[]>(['todos', 'habits']);
  });

  it('falls back to the default layout for an explicitly empty layout (orientation stability)', () => {
    expect(parseCardLayout('[]')).toEqual(DEFAULT_CARD_LAYOUT);
  });

  it('serializes and round-trips', () => {
    const layout: OverviewCardId[] = ['focus', 'plan'];
    expect(serializeCardLayout(layout)).toBe(JSON.stringify(layout));
    expect(parseCardLayout(serializeCardLayout(layout))).toEqual(layout);
  });

  it('serialize dedupes and drops unknown ids', () => {
    expect(
      parseCardLayout(serializeCardLayout(['focus', 'nope' as OverviewCardId, 'focus'])),
    ).toEqual(['focus']);
  });

  it('toggleCardVisibility removes and re-inserts at default position', () => {
    const full = [...OVERVIEW_CARD_IDS];
    const withoutHabits = toggleCardVisibility(full, 'habits');
    expect(withoutHabits).not.toContain('habits');
    expect(withoutHabits.length).toBe(full.length - 1);
    // Re-inserting lands before the first card whose default order comes later.
    const restored = toggleCardVisibility(withoutHabits, 'habits');
    expect(restored).toEqual(full);
  });

  it('moveCard swaps neighbors and is safe at boundaries', () => {
    const a = 'a' as OverviewCardId;
    const b = 'b' as OverviewCardId;
    const c = 'c' as OverviewCardId;
    const layout: OverviewCardId[] = [a, b, c];
    expect(moveCard(layout, b, -1)).toEqual([b, a, c]);
    expect(moveCard(layout, b, 1)).toEqual([a, c, b]);
    expect(moveCard(layout, a, -1)).toEqual([a, b, c]);
    expect(moveCard(layout, c, 1)).toEqual([a, b, c]);
    expect(moveCard(layout, 'zzz' as OverviewCardId, 1)).toEqual([a, b, c]);
  });
});

describe('greeting / date logic', () => {
  it('maps hours to greetings', () => {
    expect(getGreeting(4)).toBe('Good night');
    expect(getGreeting(5)).toBe('Good morning');
    expect(getGreeting(11)).toBe('Good morning');
    expect(getGreeting(12)).toBe('Good afternoon');
    expect(getGreeting(17)).toBe('Good afternoon');
    expect(getGreeting(18)).toBe('Good evening');
    expect(getGreeting(23)).toBe('Good evening');
  });
});

describe('shapeTodosSummary', () => {
  const today = '2026-03-10';
  it('buckets overdue, due-today, and pending; preview bounded to 4', () => {
    const todos = [
      makeTodo({ id: '1', title: 'old', due_date: '2026-03-08' }),
      makeTodo({ id: '2', title: 'today', due_date: today }),
      makeTodo({ id: '3', title: 'future', due_date: '2026-03-12' }),
      makeTodo({ id: '4', title: 'someday' }),
      makeTodo({ id: '5', title: 'done', completed: 1 }),
      makeTodo({ id: '6', title: 'extra-pending' }),
    ];
    const summary = shapeTodosSummary(todos, today);
    expect(summary.overdueCount).toBe(1);
    expect(summary.dueTodayCount).toBe(1);
    expect(summary.pendingCount).toBe(5);
    expect(summary.preview.map((t) => t.id)).toEqual(['1', '2', '3', '4']);
  });

  it('handles an empty list', () => {
    const summary = shapeTodosSummary([], today);
    expect(summary.pendingCount).toBe(0);
    expect(summary.preview).toEqual([]);
  });
});

describe('shapePlanProgressSummary', () => {
  function makePlan(overrides: Partial<DailyPlan> = {}): DailyPlan {
    return {
      id: 'plan_1',
      date_key: '2026-03-10',
      intention: 'Ship it',
      top_todo_ids: '["t1","t2","missing"]',
      focus_target_minutes: 120,
      notes: '',
      reflection: '',
      energy_score: null,
      status: 'committed',
      completed_at: null,
      created_at: '',
      updated_at: '',
      deleted_at: null,
      ...overrides,
    };
  }

  it('counts only existing top todos and their completion', () => {
    const todos = [makeTodo({ id: 't1', completed: 1 }), makeTodo({ id: 't2' })];
    const summary = shapePlanProgressSummary(makePlan(), todos);
    expect(summary.hasPlan).toBe(true);
    expect(summary.totalPriorities).toBe(2);
    expect(summary.completedPriorities).toBe(1);
    expect(summary.intention).toBe('Ship it');
    expect(summary.status).toBe('committed');
  });

  it('reports no plan when null', () => {
    expect(shapePlanProgressSummary(null, [])).toEqual({
      hasPlan: false,
      status: null,
      intention: null,
      totalPriorities: 0,
      completedPriorities: 0,
    });
  });
});

describe('shapeHabitsSummary', () => {
  const today = '2026-03-10'; // a Tuesday
  const everyDayHistory = (target: number) =>
    JSON.stringify([
      {
        effective_from_date: '2026-01-01',
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        target_per_day: target,
      },
    ]);

  it('builds rings for scheduled habits with today counts capped at target', () => {
    const habits = [
      {
        id: 'h1',
        name: 'Water',
        color: '#00f',
        target_per_day: 2,
        rule_history: everyDayHistory(2),
      },
      {
        id: 'h2',
        name: 'Read',
        color: '#0f0',
        target_per_day: 1,
        rule_history: everyDayHistory(1),
      },
    ];
    const completions = [
      { habit_id: 'h1', date_key: today, count: 5 },
      { habit_id: 'h2', date_key: '2026-03-09', count: 1 },
    ];
    const summary = shapeHabitsSummary(habits, completions, today);
    expect(summary.scheduledToday).toBe(2);
    expect(summary.rings).toEqual([
      { id: 'h1', name: 'Water', color: '#00f', count: 2, target: 2 },
      { id: 'h2', name: 'Read', color: '#0f0', count: 0, target: 1 },
    ]);
    expect(summary.completedToday).toBe(1);
  });

  it('excludes unscheduled habits', () => {
    const weekdayOnly = JSON.stringify([
      { effective_from_date: '2026-01-01', weekdays: [1, 3], target_per_day: 1 }, // Mon/Wed only
    ]);
    const summary = shapeHabitsSummary(
      [{ id: 'h1', name: 'X', color: '#000', target_per_day: 1, rule_history: weekdayOnly }],
      [],
      today,
    );
    expect(summary.scheduledToday).toBe(0);
    expect(summary.rings).toEqual([]);
  });

  // F2: the numerator must span ALL scheduled habits; rings stay a capped
  // display sample so completions beyond the first 6 are still counted.
  it('counts completedToday over all scheduled habits when more than 6 are scheduled', () => {
    const habits = Array.from({ length: 8 }, (_, i) => ({
      id: `h${i + 1}`,
      name: `Habit ${i + 1}`,
      color: '#00f',
      target_per_day: 1,
      rule_history: everyDayHistory(1),
    }));
    const completions = [
      { habit_id: 'h7', date_key: today, count: 1 },
      { habit_id: 'h8', date_key: today, count: 1 },
    ];
    const summary = shapeHabitsSummary(habits, completions, today);
    expect(summary.scheduledToday).toBe(8);
    expect(summary.completedToday).toBe(2);
    // Rings remain a display sample of the first six scheduled habits.
    expect(summary.rings.map((ring) => ring.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  });

  // F1: durable lifecycle (migration 20) — paused/archived habits never
  // render rings or inflate today's counts; legacy rows (no status) are active.
  it('excludes paused and archived habits from today summary', () => {
    const habits = [
      {
        id: 'active',
        name: 'Active',
        color: '#00f',
        target_per_day: 1,
        rule_history: everyDayHistory(1),
        status: 'active' as const,
      },
      {
        id: 'paused',
        name: 'Paused',
        color: '#0f0',
        target_per_day: 1,
        rule_history: everyDayHistory(1),
        status: 'paused' as const,
      },
      {
        id: 'archived',
        name: 'Archived',
        color: '#f00',
        target_per_day: 1,
        rule_history: everyDayHistory(1),
        status: 'archived' as const,
      },
      {
        id: 'legacy',
        name: 'Legacy',
        color: '#000',
        target_per_day: 1,
        rule_history: everyDayHistory(1),
      },
    ];
    // Completions for paused/archived on today must not count as completed.
    const completions = [
      { habit_id: 'paused', date_key: today, count: 1 },
      { habit_id: 'archived', date_key: today, count: 1 },
    ];
    const summary = shapeHabitsSummary(habits, completions, today);
    expect(summary.scheduledToday).toBe(2);
    expect(summary.completedToday).toBe(0);
    expect(summary.rings.map((ring) => ring.id)).toEqual(['active', 'legacy']);
  });

  it('isActiveHabit treats undefined status as active and only paused/archived as inactive', () => {
    expect(isActiveHabit({})).toBe(true);
    expect(isActiveHabit({ status: 'active' })).toBe(true);
    expect(isActiveHabit({ status: 'paused' })).toBe(false);
    expect(isActiveHabit({ status: 'archived' })).toBe(false);
  });
});

describe('shapeFocusWeekSummary', () => {
  it('sums focus minutes per day across the week, ignoring breaks', () => {
    const weekKeys = ['2026-03-09', '2026-03-10'];
    const sessions = [
      { started_at: '2026-03-09T09:00:00', duration_seconds: 1500, session_type: 'focus' },
      { started_at: '2026-03-09T11:00:00', duration_seconds: 600, session_type: 'short_break' },
      { started_at: '2026-03-10T08:00:00', duration_seconds: 3000, session_type: 'focus' },
    ];
    const summary = shapeFocusWeekSummary(sessions, weekKeys);
    expect(summary.perDayMinutes).toEqual([
      { dateKey: '2026-03-09', minutes: 25 },
      { dateKey: '2026-03-10', minutes: 50 },
    ]);
    expect(summary.focusMinutes).toBe(75);
    expect(summary.sessionCount).toBe(2);
  });

  it('zero-fills days without sessions', () => {
    const summary = shapeFocusWeekSummary([], ['2026-03-09']);
    expect(summary.focusMinutes).toBe(0);
    expect(summary.sessionCount).toBe(0);
    expect(summary.perDayMinutes).toEqual([{ dateKey: '2026-03-09', minutes: 0 }]);
  });

  // F12: corrupt timestamps are skipped instead of poisoning buckets with
  // a "NaN-NaN-NaN" date key.
  it('skips sessions with corrupt started_at instead of bucketing NaN keys', () => {
    const summary = shapeFocusWeekSummary(
      [
        { started_at: 'not-a-timestamp', duration_seconds: 600, session_type: 'focus' },
        { started_at: '2026-03-09T09:00:00', duration_seconds: 1500, session_type: 'focus' },
      ],
      ['2026-03-09'],
    );
    expect(summary.sessionCount).toBe(1);
    expect(summary.focusMinutes).toBe(25);
    expect(summary.perDayMinutes).toEqual([{ dateKey: '2026-03-09', minutes: 25 }]);
  });
});

describe('shapeWorkoutSummary', () => {
  it('counts a recovered workout on its completion day instead of its save day', () => {
    const completed = new Date(2026, 9, 18, 23, 55);
    const saved = new Date(2026, 9, 19, 0, 5);
    const logs = [
      { routine_id: 'r1', completed_at: completed.toISOString(), created_at: saved.toISOString() },
    ];
    const names = new Map([['r1', 'Push Day']]);
    expect(shapeWorkoutSummary(logs, names, ['2026-10-18'])).toMatchObject({
      sessionsThisWeek: 1,
      lastWorkoutDateKey: '2026-10-18',
    });
    expect(shapeWorkoutSummary(logs, names, ['2026-10-19']).sessionsThisWeek).toBe(0);
  });

  it('keeps the performed name when the routine is renamed or removed', () => {
    const logs = [{ routine_id: 'r1', date_key: '2026-10-18', routine_name: 'Push Day' }];
    const week = ['2026-10-18'];
    expect(shapeWorkoutSummary(logs, new Map([['r1', 'New routine']]), week).lastWorkoutName).toBe(
      'Push Day',
    );
    expect(shapeWorkoutSummary(logs, new Map(), week).lastWorkoutName).toBe('Push Day');
  });

  it('counts this-week sessions and finds the last workout by date key', () => {
    const names = new Map([['r1', 'Push Day']]);
    const logs = [
      { date_key: '2026-03-04', routine_id: 'r1' },
      { date_key: '2026-03-09', routine_id: 'r1' },
      { date_key: '2026-03-10', routine_id: 'r9' },
    ];
    const summary = shapeWorkoutSummary(logs, names, ['2026-03-09', '2026-03-10']);
    expect(summary.sessionsThisWeek).toBe(2);
    expect(summary.lastWorkoutDateKey).toBe('2026-03-10');
    expect(summary.lastWorkoutName).toBeNull();
  });

  it('carries the schedule-aware Today state without changing legacy log shaping', () => {
    const summary = shapeWorkoutSummary([], new Map([['r1', 'Push Day']]), ['2026-03-09'], {
      state: 'planned',
      plannedWorkoutName: 'Push Day',
    });
    expect(summary).toMatchObject({
      sessionsThisWeek: 0,
      todayState: 'planned',
      plannedWorkoutName: 'Push Day',
    });
  });

  it('falls back to created_at when date_key is absent', () => {
    const summary = shapeWorkoutSummary(
      [{ created_at: '2026-03-09T07:00:00.000Z', routine_id: 'r1' }],
      new Map([['r1', 'Legs']]),
      ['2026-03-09'],
    );
    expect(summary.sessionsThisWeek).toBe(1);
    expect(summary.lastWorkoutName).toBe('Legs');
  });

  // F12: a corrupt created_at yields no date key instead of "NaN-NaN-NaN".
  it('ignores logs with corrupt created_at when date_key is absent', () => {
    const summary = shapeWorkoutSummary(
      [{ created_at: 'garbage', routine_id: 'r1' }],
      new Map([['r1', 'Legs']]),
      ['2026-03-09'],
    );
    expect(summary.sessionsThisWeek).toBe(0);
    expect(summary.lastWorkoutDateKey).toBeNull();
    expect(summary.lastWorkoutName).toBeNull();
  });
});

describe('shapeCaloriesSummary', () => {
  it('computes consumed, remaining, and ratio', () => {
    const summary = shapeCaloriesSummary([{ calories: 300 }, { calories: 500 }], 2000);
    expect(summary.consumed).toBe(800);
    expect(summary.remaining).toBe(1200);
    expect(summary.ratio).toBeCloseTo(0.4, 5);
  });

  it('clamps remaining at zero when over goal', () => {
    const summary = shapeCaloriesSummary([{ calories: 2500 }], 2000);
    expect(summary.remaining).toBe(0);
    expect(summary.ratio).toBeGreaterThan(1);
  });
});

describe('shapeProjectsSummary / shapeGoalsSummary', () => {
  it('keeps live projects (active + paused), bounded preview', () => {
    const projects = [
      { id: 'p1', name: 'A', color: '#111', status: 'active' },
      { id: 'p2', name: 'B', color: '#222', status: 'paused' },
      { id: 'p3', name: 'C', color: '#333', status: 'active' },
      { id: 'p4', name: 'D', color: '#444', status: 'completed' },
      { id: 'p5', name: 'E', color: '#555', status: 'archived' },
    ] as never[];
    const summary = shapeProjectsSummary(projects);
    expect(summary.activeCount).toBe(3);
    expect(summary.preview.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
  });

  it('averages goal progress over live goals (active + paused)', () => {
    const goals = [
      { id: 'g1', title: 'G1', status: 'active', progress_percent: 40 },
      { id: 'g2', title: 'G2', status: 'paused', progress_percent: 80 },
      { id: 'g3', title: 'Done', status: 'completed', progress_percent: 100 },
      { id: 'g4', title: 'Old', status: 'archived', progress_percent: 100 },
    ] as never[];
    const summary = shapeGoalsSummary(goals);
    expect(summary.activeCount).toBe(2);
    expect(summary.averageProgress).toBe(60);
    expect(summary.preview.map((g) => g.id)).toEqual(['g1', 'g2']);
  });

  it('handles empty inputs', () => {
    expect(shapeProjectsSummary([])).toEqual({ activeCount: 0, preview: [] });
    expect(shapeGoalsSummary([])).toEqual({ activeCount: 0, averageProgress: 0, preview: [] });
  });
});

describe('hasTrackedDashboardData', () => {
  const EMPTY_PRESENCE = {
    todosTotal: 0,
    habitsTotal: 0,
    routinesTotal: 0,
    projectsActive: 0,
    goalsActive: 0,
    hasPlan: false,
    focusSessionsInWindow: 0,
    workoutsInWindow: 0,
    caloriesToday: 0,
    calorieHistoryInWindow: false,
    momentumActiveDays: 0,
  };

  // F9 regression: the zero-data gate used to read only TODAY's pending work,
  // so a device whose tasks were all completed (or whose only habit is paused)
  // fell through to the "Nothing tracked yet" panel and the first-run
  // onboarding card, which contradict the To-Do card's own "All clear" copy.
  it('treats a completed-only todo history as tracked data', () => {
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, todosTotal: 4 })).toBe(true);
  });

  it('treats a paused-only habit list and saved routines as tracked data', () => {
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, habitsTotal: 2 })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, routinesTotal: 1 })).toBe(true);
  });

  it('treats history outside today and a committed plan as tracked data', () => {
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, focusSessionsInWindow: 1 })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, workoutsInWindow: 1 })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, calorieHistoryInWindow: true })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, hasPlan: true })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, projectsActive: 1 })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, goalsActive: 1 })).toBe(true);
  });

  it('keeps a genuine first run (no rows anywhere) as zero data', () => {
    expect(hasTrackedDashboardData(EMPTY_PRESENCE)).toBe(false);
    // Today-scheduled/resumable workout and Garden growth are the two
    // schedule-derived signals that can exist without any stored history row.
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, workoutTodayState: 'planned' })).toBe(true);
    expect(hasTrackedDashboardData({ ...EMPTY_PRESENCE, momentumActiveDays: 1 })).toBe(true);
  });
});
