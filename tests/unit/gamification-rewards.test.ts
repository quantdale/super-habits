import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  actionSourceKey,
  buildDailyQuests,
  computeActionReward,
  isFreezeAccountingInconsistent,
  legacyActionSourceKeys,
  levelFromXp,
  planAutoFreeze,
  selectDailyQuestTemplates,
  streakFreezeState,
  streakMultiplier,
} from '@/features/gamification/gamification.domain';
import {
  MAX_BANKED_FREEZES,
  XP_AWARDS,
  type DayFacts,
} from '@/features/gamification/gamification.types';

const EMPTY_FACTS: DayFacts = {
  habitCheckins: 0,
  todosCompleted: 0,
  focusSessions: 0,
  focusMinutes: 0,
  workouts: 0,
  mealsLogged: 0,
  xpEarned: 0,
  planCommitted: 0,
};

describe('features/gamification/gamification.domain quests, XP, and freezes', () => {
  it('rotates daily quests deterministically per dateKey with distinct metrics', () => {
    const first = selectDailyQuestTemplates('2026-04-10');
    const second = selectDailyQuestTemplates('2026-04-10');
    assert.deepEqual(
      first.map((q) => q.id),
      second.map((q) => q.id),
    );
    assert.equal(new Set(first.map((q) => q.metric)).size, first.length);
  });

  it('computes monotonic level progression and clamps negative XP safely', () => {
    const neg = levelFromXp(-500);
    assert.equal(neg.level, 1);
    assert.equal(neg.totalXp, 0);

    const lvl1 = levelFromXp(0);
    const exactLvl2 = levelFromXp(lvl1.xpForNextLevel);
    assert.equal(exactLvl2.level, 2);
    assert.equal(exactLvl2.xpIntoLevel, 0);
    assert.ok(exactLvl2.xpForNextLevel > lvl1.xpForNextLevel);
  });

  it('plans auto-freezes up to banked capacity and refuses gaps longer than the bank', () => {
    const todayKey = '2026-04-10';
    // Yesterday active -> no freeze needed.
    assert.deepEqual(
      planAutoFreeze({
        days: [{ dateKey: '2026-04-09', active: true, frozen: false }],
        todayKey,
        banked: 2,
      }),
      [],
    );

    // Two-day absence bridged when banked >= 2.
    assert.deepEqual(
      planAutoFreeze({
        days: [{ dateKey: '2026-04-07', active: true, frozen: false }],
        todayKey,
        banked: 2,
      }),
      ['2026-04-09', '2026-04-08'],
    );

    // Gap longer than bank -> refuse to waste freezes.
    assert.deepEqual(
      planAutoFreeze({
        days: [{ dateKey: '2026-04-06', active: true, frozen: false }],
        todayKey,
        banked: 2,
      }),
      [],
    );

    // Accounting inconsistency surfaced instead of clamped away.
    const bad = streakFreezeState({ earned: 1, used: 3 });
    assert.equal(bad.used, 3);
    assert.equal(bad.banked, 0);
    assert.equal(isFreezeAccountingInconsistent(bad), true);
    assert.equal(streakFreezeState({ earned: 10, used: 0 }).banked, MAX_BANKED_FREEZES);
  });

  it('builds stable per-day vs single-use action source keys and legacy todo fallback', () => {
    assert.equal(actionSourceKey('habit', 'habit_1', '2026-04-10'), '2026-04-10:habit_1');
    assert.equal(actionSourceKey('todo', 'todo_1', '2026-04-10'), '2026-04-10:todo_1');
    assert.equal(actionSourceKey('nutrition', 'cal_1', '2026-04-10'), '2026-04-10');
    assert.equal(actionSourceKey('focus', 'pom_1', '2026-04-10'), 'pom_1');
    assert.deepEqual(legacyActionSourceKeys('todo', 'todo_1'), ['todo_1']);
    assert.deepEqual(legacyActionSourceKeys('habit', 'habit_1'), []);
  });

  it('pays newly eligible quests using paid identity (not derived complete), applies streak multipliers, and awards perfect day once', () => {
    const dateKey = '2026-04-10';
    const templates = selectDailyQuestTemplates(dateKey);
    const firstQuest = templates[0];

    // Simulate facts already meeting the first quest target after the action,
    // while `completedQuestIds` (persisted paid records) is still empty.
    const facts: DayFacts = { ...EMPTY_FACTS };
    if (firstQuest.metric === 'habit_checkins') facts.habitCheckins = firstQuest.target;
    else if (firstQuest.metric === 'todos_completed') facts.todosCompleted = firstQuest.target;
    else if (firstQuest.metric === 'focus_sessions') facts.focusSessions = firstQuest.target;
    else if (firstQuest.metric === 'focus_minutes') facts.focusMinutes = firstQuest.target;
    else if (firstQuest.metric === 'workouts') facts.workouts = firstQuest.target;
    else if (firstQuest.metric === 'meals_logged') facts.mealsLogged = firstQuest.target;
    else if (firstQuest.metric === 'xp_earned') facts.xpEarned = firstQuest.target;
    else if (firstQuest.metric === 'plan_committed') facts.planCommitted = firstQuest.target;

    const questsBefore = buildDailyQuests({ dateKey, facts, completedQuestIds: [] });
    assert.equal(questsBefore[0].complete, true);
    assert.equal(questsBefore[0].paid, false);

    const streakDays = [
      { dateKey: '2026-04-04', active: true, frozen: false },
      { dateKey: '2026-04-05', active: true, frozen: false },
      { dateKey: '2026-04-06', active: true, frozen: false },
      { dateKey: '2026-04-07', active: true, frozen: false },
      { dateKey: '2026-04-08', active: true, frozen: false },
      { dateKey: '2026-04-09', active: true, frozen: false },
    ];

    const reward = computeActionReward({
      kind: 'habit',
      sourceKey: `${dateKey}:habit_1`,
      dateKey,
      todayKey: dateKey,
      xpBefore: 0,
      streakDays,
      freezes: { earned: 0, used: 0, banked: 0 },
      facts,
      quests: questsBefore,
      dayCompletion: { activeHabits: 1, completedHabitsAfter: 1, wasComplete: false },
      recordedStreakMilestones: [3],
      recordedFreezeMilestones: [],
    });

    assert.equal(reward.streakAfter.current, 7);
    assert.equal(reward.multiplier, streakMultiplier(7));
    assert.equal(reward.completedQuestIds.includes(firstQuest.id), true);
    assert.equal(reward.perfectDay, true);
    assert.equal(reward.streakMilestone, 7);
    assert.equal(reward.freezeGranted, true);
    assert.ok(reward.xpAwarded >= XP_AWARDS.habit + XP_AWARDS.quest + XP_AWARDS.perfect_day);

    // Re-running when day was already complete must not emit a second perfect_day event.
    const second = computeActionReward({
      kind: 'habit',
      sourceKey: `${dateKey}:habit_2`,
      dateKey,
      todayKey: dateKey,
      xpBefore: reward.totalXpAfter,
      streakDays: [...streakDays, { dateKey, active: true, frozen: false }],
      freezes: { earned: 1, used: 0, banked: 1 },
      facts,
      quests: buildDailyQuests({
        dateKey,
        facts,
        completedQuestIds: reward.completedQuestIds,
      }),
      dayCompletion: { activeHabits: 2, completedHabitsAfter: 2, wasComplete: true },
      recordedStreakMilestones: [3, 7],
      recordedFreezeMilestones: [7],
    });
    assert.equal(second.perfectDay, false);
    assert.equal(
      second.events.some((e) => e.kind === 'perfect_day'),
      false,
    );
  });
});
