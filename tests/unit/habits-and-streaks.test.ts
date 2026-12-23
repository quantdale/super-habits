import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStreakRun,
  fillStreakDayGaps,
  type StreakRunDay,
} from '@/features/habits/habitStreak.domain';
import {
  applyHabitLifecycleTransition,
  buildDayCompletions,
  buildInitialHabitRule,
  calculateCurrentStreak,
  calculateLongestStreak,
  isHabitActionableOn,
  shouldAwardHabitFastPath,
  upsertHabitRule,
  WEEKDAY_HABIT_WEEKDAYS,
} from '@/features/habits/habits.domain';

describe('features/habits/habitStreak.domain computeStreakRun', () => {
  it('grants today-grace (atRisk) and bridges off-days and frozen days in dense mode', () => {
    const days: StreakRunDay[] = [
      { dateKey: '2026-03-01', required: true, completed: true },
      { dateKey: '2026-03-02', required: false, completed: false }, // off-day bridges
      { dateKey: '2026-03-03', required: true, completed: false, frozen: true }, // freeze bridges
      { dateKey: '2026-03-04', required: true, completed: true },
      { dateKey: '2026-03-05', required: true, completed: false }, // unfinished today -> grace
    ];
    const run = computeStreakRun(days, '2026-03-05');
    assert.equal(run.current, 2);
    assert.equal(run.longest, 2);
    assert.equal(run.activeToday, false);
    assert.equal(run.atRisk, true);
    assert.equal(run.lastActiveDateKey, '2026-03-04');
  });

  it('breaks current run on a missed required day while preserving prior longest run', () => {
    const days: StreakRunDay[] = [
      { dateKey: '2026-03-01', required: true, completed: true },
      { dateKey: '2026-03-02', required: true, completed: true },
      { dateKey: '2026-03-03', required: true, completed: true },
      { dateKey: '2026-03-04', required: true, completed: false }, // miss
      { dateKey: '2026-03-05', required: true, completed: true },
    ];
    const run = computeStreakRun(days, '2026-03-05');
    assert.equal(run.current, 1);
    assert.equal(run.longest, 3);
    assert.equal(run.activeToday, true);
    assert.equal(run.atRisk, false);
  });

  it('treats missing calendar dates as misses in sparse mode and requires yesterday active/frozen for grace', () => {
    const sparseAlive: StreakRunDay[] = [
      { dateKey: '2026-03-02', required: true, completed: true },
      { dateKey: '2026-03-03', required: true, completed: false, frozen: true },
      { dateKey: '2026-03-04', required: true, completed: true },
    ];
    const alive = computeStreakRun(sparseAlive, '2026-03-05', { sparse: true });
    assert.equal(alive.current, 2);
    assert.equal(alive.atRisk, true);

    const broken = computeStreakRun(
      [{ dateKey: '2026-03-03', required: true, completed: true }],
      '2026-03-05',
      { sparse: true },
    );
    assert.equal(broken.current, 0);
    assert.equal(broken.longest, 1);
    assert.equal(broken.atRisk, false);
  });

  it('expands sparse day series into contiguous gap-filled entries', () => {
    const filled = fillStreakDayGaps(
      [{ dateKey: '2026-03-01', required: true, completed: true }],
      '2026-03-03',
    );
    assert.deepEqual(
      filled.map((d) => [d.dateKey, d.completed]),
      [
        ['2026-03-01', true],
        ['2026-03-02', false],
        ['2026-03-03', false],
      ],
    );
  });
});

describe('features/habits/habits.domain scheduling, lifecycle, and fast-path guards', () => {
  it('deduplicates no-op rule edits so history only grows on real schedule/target changes', () => {
    const initial = buildInitialHabitRule('2026-03-01', 2, [1, 2, 3, 4, 5]);
    const noOp = upsertHabitRule(initial, {
      effective_from_date: '2026-03-10',
      weekdays: [5, 4, 3, 2, 1],
      target_per_day: 2,
    });
    assert.equal(noOp.length, 1);

    const changed = upsertHabitRule(noOp, {
      effective_from_date: '2026-03-10',
      weekdays: [1, 2, 3, 4, 5],
      target_per_day: 3,
    });
    assert.equal(changed.length, 2);
    assert.equal(changed[1].target_per_day, 3);
  });

  it('collapses same-day pause+resume and bridges multi-day pauses without breaking streaks', () => {
    const paused = applyHabitLifecycleTransition([], 'paused', '2026-03-04');
    assert.deepEqual(paused, [
      { status: 'paused', from_date_key: '2026-03-04', to_date_key: null },
    ]);

    const sameDayResumed = applyHabitLifecycleTransition(paused, 'active', '2026-03-04');
    assert.deepEqual(sameDayResumed, []);

    const laterResumed = applyHabitLifecycleTransition(paused, 'active', '2026-03-07');
    assert.deepEqual(laterResumed, [
      { status: 'paused', from_date_key: '2026-03-04', to_date_key: '2026-03-06' },
    ]);

    const rules = buildInitialHabitRule('2026-03-02', 1, WEEKDAY_HABIT_WEEKDAYS);
    // 2026-03-02 Mon, 03 Tue (done), 04-06 paused, 07 Sat/08 Sun off, 09 Mon (done)
    assert.equal(isHabitActionableOn(rules, '2026-03-01', 1, undefined, laterResumed), false);
    assert.equal(isHabitActionableOn(rules, '2026-03-05', 1, undefined, laterResumed), false);
    assert.equal(isHabitActionableOn(rules, '2026-03-07', 1, undefined, laterResumed), false);
    assert.equal(isHabitActionableOn(rules, '2026-03-09', 1, undefined, laterResumed), true);

    const days = buildDayCompletions(
      [
        { date_key: '2026-03-02', count: 1 },
        { date_key: '2026-03-03', count: 1 },
        { date_key: '2026-03-09', count: 1 },
      ],
      1,
      undefined,
      rules,
      undefined,
      '2026-03-09',
      laterResumed,
    );
    assert.equal(calculateCurrentStreak(days, '2026-03-09'), 3);
    assert.equal(calculateLongestStreak(days, '2026-03-09'), 3);
  });

  it('refuses gamification fast-path XP for zero counts or backdated habit writes', () => {
    assert.equal(shouldAwardHabitFastPath('2026-03-10', 1, '2026-03-10'), true);
    assert.equal(shouldAwardHabitFastPath('2026-03-10', 0, '2026-03-10'), false);
    assert.equal(shouldAwardHabitFastPath('2026-03-09', 1, '2026-03-10'), false);
  });
});
