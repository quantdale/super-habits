import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Habit } from '@/core/db/types';
import { ALL_HABIT_WEEKDAYS } from '@/features/habits/habits.domain';
import {
  NEW_HABIT_DRAFT,
  draftFromHabit,
  habitDraftError,
  orderHabitsForToday,
  sanitizeTargetText,
  stepTargetText,
} from '@/reboot/habits/habitGarden';
import { saveHabit } from '@/reboot/store/saveHabit';

const mocks = vi.hoisted(() => ({
  addHabit: vi.fn(async () => 'habit_new'),
  updateHabit: vi.fn(async () => undefined),
  emitSectionRefresh: vi.fn(),
}));
vi.mock('@/features/habits/habits.data', () => ({
  addHabit: mocks.addHabit,
  updateHabit: mocks.updateHabit,
}));
vi.mock('@/core/notifications/sectionRefreshBus', () => ({
  emitSectionRefresh: mocks.emitSectionRefresh,
}));

const habit = {
  id: 'habit_1',
  name: 'Read a chapter',
  target_per_day: 3,
  unit: 'pages',
  category: 'evening',
  icon: 'local-drink',
  color: '#123456',
  created_at: '2026-08-01T02:00:00.000Z',
  rule_history: JSON.stringify([
    { effective_from_date: '2026-08-01', weekdays: [1, 2, 3, 4, 5, 6, 7], target_per_day: 1 },
    { effective_from_date: '2026-08-10', weekdays: [1, 3, 5], target_per_day: 3 },
  ]),
} as unknown as Habit;

describe('orderHabitsForToday', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id).join('');

  it('puts settled habits last and keeps the stored order inside both groups', () => {
    expect(ids(orderHabitsForToday(list, new Set(['a', 'c'])))).toBe('bdac');
  });

  it('keeps every habit, including new ones, and does not mutate the input', () => {
    expect(ids(orderHabitsForToday(list, new Set(['gone'])))).toBe('abcd');
    expect(ids(orderHabitsForToday(list, new Set(['a', 'b', 'c', 'd'])))).toBe('abcd');
    expect(ids(list)).toBe('abcd');
  });
});

describe('habit draft', () => {
  it('prefills an edit from the rule in force today and keeps unlisted icon and color', () => {
    expect(draftFromHabit(habit, '2026-08-12')).toEqual({
      name: 'Read a chapter',
      targetText: '3',
      unit: 'pages',
      category: 'evening',
      icon: 'local-drink',
      color: '#123456',
      weekdays: [1, 3, 5],
    });
    expect(draftFromHabit(habit, '2026-08-05')).toMatchObject({
      targetText: '1',
      weekdays: ALL_HABIT_WEEKDAYS,
    });
  });

  it('keeps target typing inside 1..99', () => {
    expect(sanitizeTargetText('')).toBe('');
    expect(sanitizeTargetText('1x2')).toBe('12');
    expect(sanitizeTargetText('250')).toBe('99');
    expect(stepTargetText('1', -1)).toBe('1');
    expect(stepTargetText('99', 1)).toBe('99');
    expect(stepTargetText('', 1)).toBe('2');
  });

  it('rejects an empty target and an empty schedule', () => {
    expect(habitDraftError(NEW_HABIT_DRAFT)).toBeNull();
    expect(habitDraftError({ ...NEW_HABIT_DRAFT, targetText: '' })).toMatch(/between 1 and 99/);
    expect(habitDraftError({ ...NEW_HABIT_DRAFT, targetText: '0' })).toMatch(/between 1 and 99/);
    expect(habitDraftError({ ...NEW_HABIT_DRAFT, weekdays: [] })).toMatch(/at least one day/);
  });
});

describe('saveHabit', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates with the schedule and a null unit when none was typed', async () => {
    await saveHabit({ ...NEW_HABIT_DRAFT, name: '  Stretch ', weekdays: [6, 7] });
    expect(mocks.addHabit).toHaveBeenCalledWith(
      'Stretch',
      1,
      'anytime',
      'check-circle',
      '#1F7D4E',
      [6, 7],
      null,
      null,
      null,
      null,
    );
    expect(mocks.emitSectionRefresh).toHaveBeenCalledWith(['habits']);
  });

  it('updates in place without naming the reminder, so the stored one survives', async () => {
    await saveHabit(draftFromHabit(habit, '2026-08-12'), 'habit_1');
    expect(mocks.addHabit).not.toHaveBeenCalled();
    const [id, updates] = mocks.updateHabit.mock.calls[0] as unknown as [string, object];
    expect(id).toBe('habit_1');
    expect(updates).toMatchObject({ targetPerDay: 3, unit: 'pages', weekdays: [1, 3, 5] });
    expect(updates).not.toHaveProperty('reminderTime');
  });

  it('does not write or refresh when the name is blank or the write fails', async () => {
    await expect(saveHabit(NEW_HABIT_DRAFT)).rejects.toThrow('Habit name is required.');
    expect(mocks.addHabit).not.toHaveBeenCalled();
    mocks.addHabit.mockRejectedValueOnce(new Error('disk full'));
    await expect(saveHabit({ ...NEW_HABIT_DRAFT, name: 'Run' })).rejects.toThrow('disk full');
    expect(mocks.emitSectionRefresh).not.toHaveBeenCalled();
  });
});
