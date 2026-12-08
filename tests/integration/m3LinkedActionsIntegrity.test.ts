import { describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

describe('M3 Linked Actions canonical emitters, reconciliation & hygiene (real SQLite)', () => {
  it('RA-HAB-03: writes ZERO linked_action_events when no active rule matches and prunes settled rows >30 days old', async () => {
    const db = await freshDatabase();
    const { addCalorieEntry } = await import('@/features/calories/calories.data');
    const { logPomodoroSession } = await import('@/features/pomodoro/pomodoro.data');
    const { pruneSettledLinkedActionHistory } =
      await import('@/core/linked-actions/linkedActions.data');

    await addCalorieEntry({
      foodName: 'Oats',
      calories: 320,
      protein: 12,
      carbs: 54,
      fats: 6,
      fiber: 8,
      mealType: 'breakfast',
    });
    await logPomodoroSession('2026-10-17T09:00:00.000Z', '2026-10-17T09:25:00.000Z', 1500, 'focus');

    const events = await db.getAllAsync<{ id: string }>('SELECT id FROM linked_action_events');
    expect(events).toHaveLength(0);

    // Seed one old settled event (>30 days) and one recent event (2 days old)
    const nowMs = Date.parse('2026-12-08T12:00:00.000Z');
    const oldIso = '2026-10-01T10:00:00.000Z';
    const recentIso = '2026-12-06T10:00:00.000Z';
    await db.runAsync(
      `INSERT INTO linked_action_events
         (id, source_feature, source_entity_type, source_entity_id, trigger_type, occurred_at, payload, origin_kind, chain_id, root_event_id, chain_depth, created_at)
       VALUES (?, 'todos', 'todo', 't1', 'todo.completed', ?, '{}', 'user', 'ch1', ?, 0, ?)`,
      ['levt_old', oldIso, 'levt_old', oldIso],
    );
    await db.runAsync(
      `INSERT INTO linked_action_events
         (id, source_feature, source_entity_type, source_entity_id, trigger_type, occurred_at, payload, origin_kind, chain_id, root_event_id, chain_depth, created_at)
       VALUES (?, 'todos', 'todo', 't2', 'todo.completed', ?, '{}', 'user', 'ch2', ?, 0, ?)`,
      ['levt_recent', recentIso, 'levt_recent', recentIso],
    );

    const pruned = await pruneSettledLinkedActionHistory(30, nowMs);
    expect(pruned.deletedEvents).toBe(1);
    const remaining = await db.getAllAsync<{ id: string }>('SELECT id FROM linked_action_events');
    expect(remaining.map((r) => r.id)).toEqual(['levt_recent']);
  });

  it('emits workout.completed & calorie.entry_logged canonically and reconciles on deleteWorkoutLog / deleteCalorieEntry', async () => {
    const db = await freshDatabase();
    const { addHabit } = await import('@/features/habits/habits.data');
    const { addRoutine, completeRoutine, deleteWorkoutLog } =
      await import('@/features/workout/workout.data');
    const { addCalorieEntry, deleteCalorieEntry } =
      await import('@/features/calories/calories.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');

    await addHabit(
      'Move Daily',
      3,
      'morning',
      'fitness-center',
      '#FF6B4A',
      undefined,
      undefined,
      undefined,
      undefined,
      'sessions',
    );
    await addHabit(
      'Log Meals',
      3,
      'anytime',
      'favorite',
      '#E11D48',
      undefined,
      undefined,
      undefined,
      undefined,
      'meals',
    );
    const habits = await db.getAllAsync<{ id: string; name: string }>(
      'SELECT id, name FROM habits',
    );
    const moveHabit = habits.find((h) => h.name === 'Move Daily')!;
    const mealHabit = habits.find((h) => h.name === 'Log Meals')!;

    await addRoutine('Morning Lift', 'Quick test routine');
    const routine = (await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_routines'))!;

    await replaceLinkedActionRulesForSourceEntity({
      feature: 'workout',
      entityType: 'workout_routine',
      entityId: routine.id,
      rules: [
        {
          status: 'active',
          directionPolicy: 'one_way',
          triggerType: 'workout.completed',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: moveHabit.id,
            effect: {
              kind: 'progress',
              type: 'habit.increment',
              amount: 1,
              dateStrategy: 'source_date',
            },
          },
        },
      ],
    });
    const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
    await db.runAsync(
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES (?, 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
               'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL)`,
      [
        'lrule_cal_1',
        mealHabit.id,
        JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
        ruleCreatedAt,
        ruleCreatedAt,
      ],
    );

    const completed = await completeRoutine(routine.id);
    expect(completed.status).toBe('applied');
    const moveRow1 = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [moveHabit.id],
    );
    expect(moveRow1?.count).toBe(1);

    // Deleting the workout log reverses the linked habit increment cleanly (hard-deletes at 0)
    await deleteWorkoutLog(completed.logId!);
    const moveRowAfterDelete = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [moveHabit.id],
    );
    expect(moveRowAfterDelete).toBeNull();

    const mealId = await addCalorieEntry({
      foodName: 'Greek Yogurt',
      calories: 180,
      protein: 18,
      carbs: 12,
      fats: 5,
      fiber: 0,
      mealType: 'breakfast',
    });
    const mealRow1 = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [mealHabit.id],
    );
    expect(mealRow1?.count).toBe(1);

    await deleteCalorieEntry(mealId);
    const mealRowAfterDelete = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [mealHabit.id],
    );
    expect(mealRowAfterDelete).toBeNull();
  });

  it('credits focusMinutes explicitly ONLY to unit="min" habits on pomodoro.focus_completed, and credits +1 to non-minute habits', async () => {
    const db = await freshDatabase();
    const { addHabit } = await import('@/features/habits/habits.data');
    const { logPomodoroSession } = await import('@/features/pomodoro/pomodoro.data');

    await addHabit(
      'Deep Study',
      60,
      'anytime',
      'menu-book',
      '#7C3AED',
      undefined,
      undefined,
      undefined,
      undefined,
      'min',
    );
    await addHabit(
      'Focus Sessions',
      4,
      'anytime',
      'psychology',
      '#7C3AED',
      undefined,
      undefined,
      undefined,
      undefined,
      'sessions',
    );
    const habits = await db.getAllAsync<{ id: string; name: string }>(
      'SELECT id, name FROM habits',
    );
    const minuteHabit = habits.find((h) => h.name === 'Deep Study')!;
    const countHabit = habits.find((h) => h.name === 'Focus Sessions')!;

    const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
    for (const [id, targetId] of [
      ['lrule_pom_min', minuteHabit.id],
      ['lrule_pom_cnt', countHabit.id],
    ] as const) {
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES (?, 'active', 'one_way', 'pomodoro', 'pomodoro_timer', NULL, 'pomodoro.focus_completed',
                 'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL)`,
        [
          id,
          targetId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          ruleCreatedAt,
          ruleCreatedAt,
        ],
      );
    }

    const endMs = Date.now();
    const startIso = new Date(endMs - 1500 * 1000).toISOString();
    const endIso = new Date(endMs).toISOString();
    await logPomodoroSession(startIso, endIso, 1500, 'focus');

    const minuteRow = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [minuteHabit.id],
    );
    const countRow = await db.getFirstAsync<{ count: number }>(
      'SELECT count FROM habit_completions WHERE habit_id = ?',
      [countHabit.id],
    );
    expect(minuteRow?.count).toBe(25);
    expect(countRow?.count).toBe(1);
  });

  it('reconciles todo reopen cleanly and allows genuine re-completion to apply once', async () => {
    const db = await freshDatabase();
    const { addTodo, completeTodo, setTodoCompletionState } =
      await import('@/features/todos/todos.data');
    const { addHabit } = await import('@/features/habits/habits.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');

    await addHabit(
      'Water',
      4,
      'anytime',
      'water-drop',
      '#22C55E',
      undefined,
      undefined,
      undefined,
      undefined,
      'glasses',
    );
    const habit = (await db.getFirstAsync<{ id: string }>('SELECT id FROM habits'))!;
    await addTodo({ title: 'Drink morning water' });
    const todo = (await db.getFirstAsync<{ id: string }>('SELECT id FROM todos'))!;

    await replaceLinkedActionRulesForSourceEntity({
      feature: 'todos',
      entityType: 'todo',
      entityId: todo.id,
      rules: [
        {
          status: 'active',
          directionPolicy: 'one_way',
          triggerType: 'todo.completed',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: habit.id,
            effect: {
              kind: 'progress',
              type: 'habit.increment',
              amount: 1,
              dateStrategy: 'source_date',
            },
          },
        },
      ],
    });

    await completeTodo(todo.id);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habit.id],
        )
      )?.count,
    ).toBe(1);

    // Reopen todo -> reverses the linked increment
    await setTodoCompletionState(todo.id, 0);
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ?',
        [habit.id],
      ),
    ).toBeNull();

    // Re-complete todo -> applies cleanly once again (previous execution was marked 'reversed')
    await completeTodo(todo.id);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habit.id],
        )
      )?.count,
    ).toBe(1);
  });

  it('reverses a backdated calorie entry on its credited date (dateStrategy: today) and reconciles date moves', async () => {
    const db = await freshDatabase();
    const { addHabit } = await import('@/features/habits/habits.data');
    const { addCalorieEntry, deleteCalorieEntry, updateCalorieEntry } =
      await import('@/features/calories/calories.data');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = toDateKey(yesterday);
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const twoDaysAgoKey = toDateKey(twoDaysAgo);

    const todayHabitId = await addHabit('Logged Today', 2, 'anytime', undefined, '#22C55E');
    const sourceDateHabitId = await addHabit('Source Day Log', 2, 'anytime', undefined, '#3B82F6');
    const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
    await db.runAsync(
      `UPDATE habits SET created_at = ?, rule_history = '[]', lifecycle_history = '[]'`,
      [ruleCreatedAt],
    );

    await db.runAsync(
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES (?, 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
               'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL),
              (?, 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
               'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL)`,
      [
        'lrule_cal_today',
        todayHabitId,
        JSON.stringify({ amount: 1, dateStrategy: 'today' }),
        ruleCreatedAt,
        ruleCreatedAt,
        'lrule_cal_source_date',
        sourceDateHabitId,
        JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
        ruleCreatedAt,
        ruleCreatedAt,
      ],
    );

    const entryId = await addCalorieEntry({
      foodName: 'Oats',
      calories: 320,
      protein: 12,
      carbs: 54,
      fats: 6,
      fiber: 8,
      mealType: 'breakfast',
      consumedOn: yesterdayKey,
    });

    // 'today' rule credited todayKey; 'source_date' rule credited yesterdayKey.
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [todayHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [sourceDateHabitId, yesterdayKey],
        )
      )?.count,
    ).toBe(1);

    // Move the entry from yesterdayKey -> twoDaysAgoKey: old source_date credit retracts and new date is credited.
    const moved = await updateCalorieEntry(entryId, {
      foodName: 'Oats',
      protein: 12,
      carbs: 54,
      fats: 6,
      fiber: 8,
      mealType: 'breakfast',
      consumedOn: twoDaysAgoKey,
    });
    expect(moved).toBe('updated');
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [sourceDateHabitId, yesterdayKey],
      ),
    ).toBeNull();
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [sourceDateHabitId, twoDaysAgoKey],
        )
      )?.count,
    ).toBe(1);

    // Deleting the backdated entry reverses the 'today' habit on todayKey (the credited date), not twoDaysAgoKey.
    await deleteCalorieEntry(entryId);
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [todayHabitId, todayKey],
      ),
    ).toBeNull();
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [sourceDateHabitId, twoDaysAgoKey],
      ),
    ).toBeNull();
  });

  it('recovers a pending todo reopen reversal after a crash before post-commit reconciliation', async () => {
    const db = await freshDatabase();
    const { addTodo, completeTodo } = await import('@/features/todos/todos.data');
    const { addHabit } = await import('@/features/habits/habits.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { recoverPendingLinkedActions } =
      await import('@/core/linked-actions/linkedActions.recovery');

    const habitId = await addHabit('Stretch', 2, 'anytime', 'self-improvement', '#22C55E');
    await addTodo({ title: 'Evening stretch' });
    const todo = (await db.getFirstAsync<{ id: string }>('SELECT id FROM todos'))!;

    await replaceLinkedActionRulesForSourceEntity({
      feature: 'todos',
      entityType: 'todo',
      entityId: todo.id,
      rules: [
        {
          status: 'active',
          directionPolicy: 'one_way',
          triggerType: 'todo.completed',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: habitId,
            effect: {
              kind: 'progress',
              type: 'habit.increment',
              amount: 1,
              dateStrategy: 'source_date',
            },
          },
        },
      ],
    });

    await completeTodo(todo.id);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitId],
        )
      )?.count,
    ).toBe(1);

    // Simulate process exit immediately after reopening the todo in SQLite, before post-commit reversal runs.
    await db.runAsync('UPDATE todos SET completed = 0 WHERE id = ?', [todo.id]);

    const report = await recoverPendingLinkedActions();
    expect(report.replayedEvents).toBeGreaterThanOrEqual(1);
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ?',
        [habitId],
      ),
    ).toBeNull();
    const execRow = await db.getFirstAsync<{ status: string }>(
      'SELECT status FROM linked_action_executions LIMIT 1',
    );
    expect(execRow?.status).toBe('reversed');
  });
});
