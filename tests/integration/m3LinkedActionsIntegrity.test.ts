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

  it('P1 #1: inserts ZERO linked_action_events and skips post-commit dispatch when zero active rules match across todos, habits, and notifications', async () => {
    const db = await freshDatabase();
    const { addTodo, completeTodo, bulkSetTodoCompletion } =
      await import('@/features/todos/todos.data');
    const { completeTodoFromNotification } =
      await import('@/features/todos/todoNotificationActions.data');
    const { addHabit, incrementHabit, completeHabitFromNotification } =
      await import('@/features/habits/habits.data');
    const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const todo1 = await addTodo({ title: 'No rules single' });
    const todo2 = await addTodo({ title: 'No rules bulk' });
    const todo3 = await addTodo({ title: 'No rules notif' });
    const habit1 = await addHabit('No rules habit', 1);
    const habit2 = await addHabit('No rules habit notif', 1);

    // Paused rule must NOT count as active or trigger an event row.
    await db.runAsync(
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES ('link_paused', 'paused', 'one_way', 'todos', 'todo', ?, 'todo.completed',
               'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL)`,
      [todo1, habit1],
    );

    const dispatchSpy = vi.spyOn(linkedActionsEngine, 'processSourceAction');
    try {
      await completeTodo(todo1);
      await bulkSetTodoCompletion([todo2], 1);
      await completeTodoFromNotification({
        todoId: todo3,
        actionKey: `todo-reminder:${todo3}:mark_done`,
        occurrenceId: `todo-reminder:${todo3}:1`,
      });
      await incrementHabit(habit1, todayKey);
      await completeHabitFromNotification({
        habitId: habit2,
        dateKey: todayKey,
        actionKey: `habit-reminder:${habit2}:${todayKey}:mark_complete`,
        occurrenceId: `habit-reminder:${habit2}:${todayKey}`,
      });

      expect(dispatchSpy).not.toHaveBeenCalled();
      const events = await db.getAllAsync<{ id: string }>('SELECT id FROM linked_action_events');
      expect(events).toHaveLength(0);
    } finally {
      dispatchSpy.mockRestore();
      await db.closeAsync();
    }
  });

  it('P1 #2: post-commit processSourceAction failures never reject committed todo or notification writes', async () => {
    const db = await freshDatabase();
    const { addTodo, completeTodo, bulkSetTodoCompletion } =
      await import('@/features/todos/todos.data');
    const { completeTodoFromNotification } =
      await import('@/features/todos/todoNotificationActions.data');
    const { addHabit, completeHabitFromNotification } =
      await import('@/features/habits/habits.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const targetHabitId = await addHabit('Target habit', 5);
    const singleTodoId = await addTodo({ title: 'Single resilient todo' });
    const bulkTodoId = await addTodo({ title: 'Bulk resilient todo' });
    const notifTodoId = await addTodo({ title: 'Notification resilient todo' });
    const notifHabitId = await addHabit('Notification resilient habit', 1);
    const targetTodoId = await addTodo({ title: 'Target todo' });

    for (const todoId of [singleTodoId, bulkTodoId, notifTodoId]) {
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: targetHabitId,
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
    }
    await replaceLinkedActionRulesForSourceEntity({
      feature: 'habits',
      entityType: 'habit',
      entityId: notifHabitId,
      rules: [
        {
          triggerType: 'habit.completed_for_day',
          target: {
            feature: 'todos',
            entityType: 'todo',
            entityId: targetTodoId,
            effect: { kind: 'binary', type: 'todo.complete' },
          },
        },
      ],
    });

    const spy = vi
      .spyOn(linkedActionsEngine, 'processSourceAction')
      .mockRejectedValue(new Error('simulated post-commit engine failure'));
    try {
      await expect(completeTodo(singleTodoId)).resolves.toMatchObject({
        completed: 1,
        linkedActions: { matchedRuleCount: 0, notices: [] },
        linkedActionsError: expect.any(String),
      });
      await expect(bulkSetTodoCompletion([bulkTodoId], 1)).resolves.toEqual({
        changed: 1,
        skipped: 0,
      });
      await expect(
        completeTodoFromNotification({
          todoId: notifTodoId,
          actionKey: `todo-reminder:${notifTodoId}:mark_done`,
          occurrenceId: `todo-reminder:${notifTodoId}:1`,
        }),
      ).resolves.toMatchObject({
        status: 'applied',
        linkedActions: { matchedRuleCount: 0, notices: [] },
        linkedActionsError: expect.any(String),
      });
      await expect(
        completeHabitFromNotification({
          habitId: notifHabitId,
          dateKey: todayKey,
          actionKey: `habit-reminder:${notifHabitId}:${todayKey}:mark_complete`,
          occurrenceId: `habit-reminder:${notifHabitId}:${todayKey}`,
        }),
      ).resolves.toMatchObject({
        status: 'applied',
        count: 1,
        linkedActions: { matchedRuleCount: 0, notices: [] },
        linkedActionsError: expect.any(String),
      });

      const todoRows = await db.getAllAsync<{ id: string; completed: number }>(
        'SELECT id, completed FROM todos WHERE id IN (?, ?, ?) ORDER BY id',
        [singleTodoId, bulkTodoId, notifTodoId],
      );
      expect(todoRows.every((row) => row.completed === 1)).toBe(true);
      const habitCompletion = await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [notifHabitId, todayKey],
      );
      expect(habitCompletion?.count).toBe(1);
    } finally {
      spy.mockRestore();
      await db.closeAsync();
    }
  });

  it('P1 #3a: decrementHabit immediately reconciles when dropping below daily target and allows clean re-cross', async () => {
    const db = await freshDatabase();
    const { addHabit, decrementHabit, incrementHabit } =
      await import('@/features/habits/habits.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const sourceHabitId = await addHabit('Hydrate', 2);
    const targetHabitId = await addHabit('Wellness check', 3);

    await replaceLinkedActionRulesForSourceEntity({
      feature: 'habits',
      entityType: 'habit',
      entityId: sourceHabitId,
      rules: [
        {
          triggerType: 'habit.completed_for_day',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: targetHabitId,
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

    await incrementHabit(sourceHabitId, todayKey); // 1/2
    await incrementHabit(sourceHabitId, todayKey); // 2/2 -> crosses target
    await incrementHabit(sourceHabitId, todayKey); // 3/2 -> still above target
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);

    // 3 -> 2 stays at target: MUST NOT reverse yet.
    expect(await decrementHabit(sourceHabitId, todayKey)).toBe(2);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);

    // 2 -> 1 drops below target: MUST reverse immediately.
    expect(await decrementHabit(sourceHabitId, todayKey)).toBe(1);
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [targetHabitId, todayKey],
      ),
    ).toBeNull();
    expect(
      (await db.getFirstAsync<{ status: string }>('SELECT status FROM linked_action_executions'))
        ?.status,
    ).toBe('reversed');

    // Re-crossing 1 -> 2 applies cleanly once again.
    await incrementHabit(sourceHabitId, todayKey);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);
    await db.closeAsync();
  });

  it('P1 #3b: bulkSetTodoCompletion(..., 0), removeTodo, and bulkRemoveTodos immediately reconcile linked habit credits', async () => {
    const db = await freshDatabase();
    const { addTodo, bulkRemoveTodos, bulkSetTodoCompletion, completeTodo, removeTodo } =
      await import('@/features/todos/todos.data');
    const { addHabit } = await import('@/features/habits/habits.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const targetHabitId = await addHabit('Focus habit', 5);
    const bulkReopenTodo = await addTodo({ title: 'Bulk reopen source' });
    const singleDeleteTodo = await addTodo({ title: 'Single delete source' });
    const bulkDeleteTodo = await addTodo({ title: 'Bulk delete source' });

    for (const todoId of [bulkReopenTodo, singleDeleteTodo, bulkDeleteTodo]) {
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: targetHabitId,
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
    }

    await bulkSetTodoCompletion([bulkReopenTodo, bulkDeleteTodo], 1);
    await completeTodo(singleDeleteTodo);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(3);

    // 1) bulkSetTodoCompletion(..., 0) reverses bulkReopenTodo (3 -> 2) and allows clean re-complete.
    await bulkSetTodoCompletion([bulkReopenTodo], 0);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(2);
    await bulkSetTodoCompletion([bulkReopenTodo], 1);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(3);

    // 2) removeTodo on completed todo reverses singleDeleteTodo (3 -> 2).
    await removeTodo(singleDeleteTodo);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(2);

    // 3) bulkRemoveTodos on completed todo reverses bulkDeleteTodo (2 -> 1).
    await bulkRemoveTodos([bulkDeleteTodo]);
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [targetHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);
    await db.closeAsync();
  });

  it('P1 #3c: same-day updateCalorieEntry mealType change reverses previous mealType execution and dispatches new mealType', async () => {
    const db = await freshDatabase();
    const { addHabit } = await import('@/features/habits/habits.data');
    const { addCalorieEntry, updateCalorieEntry } =
      await import('@/features/calories/calories.data');
    const { toDateKey } = await import('@/lib/time');

    const todayKey = toDateKey();
    const breakfastHabitId = await addHabit('Breakfast Logged', 2);
    const dinnerHabitId = await addHabit('Dinner Logged', 2);
    const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
    await db.runAsync(
      `INSERT INTO linked_action_rules
         (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
          target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
       VALUES ('lrule_bfast', 'active', 'one_way', 'calories', 'calorie_log', 'breakfast', 'calorie.entry_logged',
               'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL),
              ('lrule_dinner', 'active', 'one_way', 'calories', 'calorie_log', 'dinner', 'calorie.entry_logged',
               'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
      [breakfastHabitId, ruleCreatedAt, ruleCreatedAt, dinnerHabitId, ruleCreatedAt, ruleCreatedAt],
    );

    const entryId = await addCalorieEntry({
      foodName: 'Eggs',
      calories: 210,
      protein: 18,
      carbs: 2,
      fats: 14,
      fiber: 0,
      mealType: 'breakfast',
      consumedOn: todayKey,
    });

    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [breakfastHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [dinnerHabitId, todayKey],
      ),
    ).toBeNull();

    // Same-day mealType change: breakfast -> dinner (with consumedOn omitted).
    await updateCalorieEntry(entryId, {
      foodName: 'Eggs',
      protein: 18,
      carbs: 2,
      fats: 14,
      fiber: 0,
      mealType: 'dinner',
    });

    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [breakfastHabitId, todayKey],
      ),
    ).toBeNull();
    expect(
      (
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [dinnerHabitId, todayKey],
        )
      )?.count,
    ).toBe(1);

    // Changing to a mealType with no matching rule ('snack') reverses dinner without inserting an orphan event.
    const eventsBeforeSnack = (await db.getAllAsync('SELECT id FROM linked_action_events')).length;
    await updateCalorieEntry(entryId, {
      foodName: 'Eggs',
      protein: 18,
      carbs: 2,
      fats: 14,
      fiber: 0,
      mealType: 'snack',
      consumedOn: todayKey,
    });
    expect(
      await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [dinnerHabitId, todayKey],
      ),
    ).toBeNull();
    expect((await db.getAllAsync('SELECT id FROM linked_action_events')).length).toBe(
      eventsBeforeSnack,
    );
    await db.closeAsync();
  });

  it('Finding 3: atomically claims reversed status with habit decrement and refuses double-reversal', async () => {
    const db = await freshDatabase();
    try {
      const { addTodo, completeTodo } = await import('@/features/todos/todos.data');
      const { addHabit, incrementHabit, reverseHabitFromLinkedAction } =
        await import('@/features/habits/habits.data');
      const { listAppliedExecutionsForSource, replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { reverseLinkedActionEffect } =
        await import('@/core/linked-actions/linkedActions.effects');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habitId = await addHabit('Daily Hydration', 10);
      // Seed 4 unrelated completions before the linked todo fires.
      for (let i = 0; i < 4; i += 1) {
        await incrementHabit(habitId, todayKey);
      }

      const todoId = await addTodo({ title: 'Evening walk' });
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
        rules: [
          {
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

      await completeTodo(todoId);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, todayKey],
          )
        )?.count,
      ).toBe(5);

      const [{ execution: staleAppliedExecution, event }] = await listAppliedExecutionsForSource({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
      });
      expect(staleAppliedExecution.status).toBe('applied');

      // Reopen the todo directly in SQLite (simulating crash recovery after reopen).
      await db.runAsync('UPDATE todos SET completed = 0 WHERE id = ?', [todoId]);

      // First reversal: atomically flips execution status to 'reversed' and decrements 5 -> 4.
      const firstReversal = await reverseLinkedActionEffect(staleAppliedExecution, event);
      expect(firstReversal).toEqual({ reversed: true, executionFinalized: true });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, todayKey],
          )
        )?.count,
      ).toBe(4);
      expect(
        (
          await db.getFirstAsync<{ status: string }>(
            'SELECT status FROM linked_action_executions WHERE id = ?',
            [staleAppliedExecution.id],
          )
        )?.status,
      ).toBe('reversed');

      // Invoking reversal a second time (even with the stale in-memory 'applied'
      // execution record, or directly on the adapter) MUST be a strict no-op.
      const secondReversal = await reverseLinkedActionEffect(staleAppliedExecution, event);
      expect(secondReversal).toEqual({ reversed: false });
      const directRepeat = await reverseHabitFromLinkedAction({
        habitId,
        delta: 1,
        dateKey: todayKey,
        executionId: staleAppliedExecution.id,
      });
      expect(directRepeat).toEqual({ reversed: false });

      // Startup recovery must also leave unrelated habit progress (4) untouched.
      const recoveryReport = await recoverPendingLinkedActions();
      expect(recoveryReport).toMatchObject({
        replayedEvents: 0,
        skippedEvents: 0,
        failedEvents: 0,
      });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, todayKey],
          )
        )?.count,
      ).toBe(4);
      expect(
        (
          await db.getFirstAsync<{ status: string }>(
            'SELECT status FROM linked_action_executions WHERE id = ?',
            [staleAppliedExecution.id],
          )
        )?.status,
      ).toBe('reversed');
    } finally {
      await db.closeAsync();
    }
  });

  it('Finding 3 rollback: failed habit mutation rolls back the reversed execution claim atomically', async () => {
    const db = await freshDatabase();
    const originalRun = db.runAsync.bind(db);
    let runSpy: { mockRestore: () => void } | null = null;
    try {
      const { addTodo, completeTodo } = await import('@/features/todos/todos.data');
      const { addHabit, incrementHabit, reverseHabitFromLinkedAction } =
        await import('@/features/habits/habits.data');
      const { listAppliedExecutionsForSource, replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habitId = await addHabit('Rollback Check', 10);
      await incrementHabit(habitId, todayKey);
      await incrementHabit(habitId, todayKey);

      const todoId = await addTodo({ title: 'Trigger task' });
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
        rules: [
          {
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

      await completeTodo(todoId);
      const [{ execution }] = await listAppliedExecutionsForSource({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
      });

      await db.runAsync('UPDATE todos SET completed = 0 WHERE id = ?', [todoId]);

      runSpy = vi.spyOn(db, 'runAsync').mockImplementation(async (sql, params) => {
        if (typeof sql === 'string' && sql.includes('UPDATE habit_completions SET count =')) {
          throw new Error('injected failure after claiming execution');
        }
        return originalRun(sql, params);
      });

      await expect(
        reverseHabitFromLinkedAction({
          habitId,
          delta: 1,
          dateKey: todayKey,
          executionId: execution.id,
        }),
      ).rejects.toThrow('injected failure after claiming execution');

      runSpy.mockRestore();
      runSpy = null;

      // Both the execution status ('applied') and the habit count (3) rolled back cleanly.
      expect(
        (
          await db.getFirstAsync<{ status: string }>(
            'SELECT status FROM linked_action_executions WHERE id = ?',
            [execution.id],
          )
        )?.status,
      ).toBe('applied');
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, todayKey],
          )
        )?.count,
      ).toBe(3);

      // Next startup recovery reverses exactly once (3 -> 2).
      const report = await recoverPendingLinkedActions();
      expect(report.replayedEvents).toBeGreaterThanOrEqual(1);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, todayKey],
          )
        )?.count,
      ).toBe(2);
      expect(
        (
          await db.getFirstAsync<{ status: string }>(
            'SELECT status FROM linked_action_executions WHERE id = ?',
            [execution.id],
          )
        )?.status,
      ).toBe('reversed');
    } finally {
      runSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Finding 4a: deleting a calorie entry whose initial dispatch failed prevents startup recovery from crediting the target habit', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, deleteCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { listPendingRecoveryLinkedActionEvents } =
        await import('@/core/linked-actions/linkedActions.data');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');

      const habitId = await addHabit('Meal Logging Habit', 3);
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_f4_cal', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
        [habitId, ruleCreatedAt, ruleCreatedAt],
      );

      dispatchSpy = vi
        .spyOn(linkedActionsEngine, 'processSourceAction')
        .mockRejectedValueOnce(new Error('simulated initial dispatch failure'));

      const entryId = await addCalorieEntry({
        foodName: 'Accidental Snack',
        calories: 240,
        protein: 6,
        carbs: 30,
        fats: 10,
        fiber: 2,
        mealType: 'snack',
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(
        await db.getAllAsync<{ source_record_id: string }>(
          'SELECT source_record_id FROM linked_action_events',
        ),
      ).toEqual([{ source_record_id: entryId }]);
      expect(await db.getAllAsync('SELECT id FROM linked_action_executions')).toHaveLength(0);

      expect(await deleteCalorieEntry(entryId)).toBe('deleted');
      expect(await listPendingRecoveryLinkedActionEvents(new Date(0).toISOString())).toHaveLength(
        0,
      );

      const report = await recoverPendingLinkedActions();
      expect(report).toMatchObject({ replayedEvents: 0, skippedEvents: 0, failedEvents: 0 });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitId],
        ),
      ).toBeNull();
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Finding 4b: deleting a workout log whose initial dispatch failed prevents startup recovery from crediting the target habit', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addRoutine, completeRoutine, deleteWorkoutLog } =
        await import('@/features/workout/workout.data');
      const { listPendingRecoveryLinkedActionEvents, replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');

      const habitId = await addHabit('Train Consistently', 3);
      await addRoutine('Upper Body', 'Test routine');
      const routine = (await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_routines'))!;

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routine.id,
        rules: [
          {
            triggerType: 'workout.completed',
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

      dispatchSpy = vi
        .spyOn(linkedActionsEngine, 'processSourceAction')
        .mockRejectedValueOnce(new Error('simulated workout dispatch failure'));

      const completed = await completeRoutine(routine.id);
      dispatchSpy.mockRestore();
      dispatchSpy = null;
      expect(completed.status).toBe('applied');
      expect(completed.logId).toBeTruthy();

      expect(
        await db.getAllAsync<{ source_record_id: string }>(
          'SELECT source_record_id FROM linked_action_events',
        ),
      ).toEqual([{ source_record_id: completed.logId }]);
      expect(await db.getAllAsync('SELECT id FROM linked_action_executions')).toHaveLength(0);

      expect(await deleteWorkoutLog(completed.logId!)).toBe(true);
      expect(await listPendingRecoveryLinkedActionEvents(new Date(0).toISOString())).toHaveLength(
        0,
      );

      const report = await recoverPendingLinkedActions();
      expect(report).toMatchObject({ replayedEvents: 0, skippedEvents: 0, failedEvents: 0 });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitId],
        ),
      ).toBeNull();
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Finding 4c: startup recovery skips and settles pending events when sources are deleted, moved, or reopened', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry } = await import('@/features/calories/calories.data');
      const { addRoutine, completeRoutine } = await import('@/features/workout/workout.data');
      const { addTodo, completeTodo } = await import('@/features/todos/todos.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { addLocalDays, toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const yesterdayKey = addLocalDays(todayKey, -1);

      const targetHabitId = await addHabit('Should Not Credit', 5);
      const targetTodoId = await addTodo({ title: 'Should Not Complete' });
      const sourceHabitId = await addHabit('Source Habit', 1);
      const sourceTodoId = await addTodo({ title: 'Source Todo' });
      await addRoutine('Source Routine', '');
      const routine = (await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_routines'))!;

      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_f4c_cal', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
        [targetHabitId, ruleCreatedAt, ruleCreatedAt],
      );
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routine.id,
        rules: [
          {
            triggerType: 'workout.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: targetHabitId,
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
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: sourceTodoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: targetHabitId,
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
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: sourceHabitId,
        rules: [
          {
            triggerType: 'habit.completed_for_day',
            target: {
              feature: 'todos',
              entityType: 'todo',
              entityId: targetTodoId,
              effect: { kind: 'binary', type: 'todo.complete' },
            },
          },
        ],
      });
      await db.runAsync('UPDATE linked_action_rules SET created_at = ?', [ruleCreatedAt]);

      // Crash initial dispatches for all four sources so pending events exist on disk.
      dispatchSpy = vi
        .spyOn(linkedActionsEngine, 'processSourceAction')
        .mockRejectedValue(new Error('simulated crash before dispatch'));

      const deletedCalId = await addCalorieEntry({
        foodName: 'Deleted directly',
        calories: 150,
        protein: 5,
        carbs: 20,
        fats: 5,
        fiber: 1,
        mealType: 'snack',
        consumedOn: todayKey,
      });
      const movedCalId = await addCalorieEntry({
        foodName: 'Moved directly',
        calories: 200,
        protein: 10,
        carbs: 20,
        fats: 8,
        fiber: 2,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });
      const workoutRes = await completeRoutine(routine.id);
      await completeTodo(sourceTodoId);
      await incrementHabit(sourceHabitId, todayKey);
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      // Simulate direct DB mutations / stale events where delete hooks were bypassed.
      await db.runAsync('UPDATE calorie_entries SET deleted_at = ? WHERE id = ?', [
        new Date().toISOString(),
        deletedCalId,
      ]);
      await db.runAsync('UPDATE calorie_entries SET consumed_on = ? WHERE id = ?', [
        yesterdayKey,
        movedCalId,
      ]);
      await db.runAsync('DELETE FROM workout_logs WHERE id = ?', [workoutRes.logId!]);
      await db.runAsync('UPDATE todos SET completed = 0 WHERE id = ?', [sourceTodoId]);
      await db.runAsync('DELETE FROM habit_completions WHERE habit_id = ?', [sourceHabitId]);

      const firstSweep = await recoverPendingLinkedActions();
      expect(firstSweep).toEqual({ replayedEvents: 0, skippedEvents: 5, failedEvents: 0 });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [targetHabitId],
        ),
      ).toBeNull();
      expect(
        (
          await db.getFirstAsync<{ completed: number }>(
            'SELECT completed FROM todos WHERE id = ?',
            [targetTodoId],
          )
        )?.completed,
      ).toBe(0);

      // All stale pending events were settled cleanly; a second sweep sees nothing pending.
      const secondSweep = await recoverPendingLinkedActions();
      expect(secondSweep).toEqual({ replayedEvents: 0, skippedEvents: 0, failedEvents: 0 });
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2 #1: lowering a unitless 3/day habit to 1/day today allows two backdated calorie entries yesterday to reach count = 2', async () => {
    const db = await freshDatabase();
    try {
      const { addHabit, updateHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry } = await import('@/features/calories/calories.data');
      const { addLocalDays, toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const yesterdayKey = addLocalDays(todayKey, -1);

      const habitId = await addHabit('Meal Check-ins', 3, 'anytime', 'favorite', '#E11D48');
      const initialCreatedAt = '2026-01-01T00:00:00.000Z';
      const yesterdayRuleHistory = JSON.stringify([
        {
          effective_from_date: yesterdayKey,
          weekdays: [1, 2, 3, 4, 5, 6, 7],
          target_per_day: 3,
        },
      ]);
      await db.runAsync(
        `UPDATE habits SET created_at = ?, rule_history = ?, lifecycle_history = '[]' WHERE id = ?`,
        [initialCreatedAt, yesterdayRuleHistory, habitId],
      );

      // Lower today's target to 1/day (unit stays null, making today binary while yesterday keeps target = 3).
      await updateHabit(habitId, {
        name: 'Meal Check-ins',
        targetPerDay: 1,
        category: 'anytime',
      });

      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2_1_cal', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
        [habitId, ruleCreatedAt, ruleCreatedAt],
      );

      await addCalorieEntry({
        foodName: 'Yesterday Oats',
        calories: 320,
        protein: 12,
        carbs: 54,
        fats: 6,
        fiber: 8,
        mealType: 'breakfast',
        consumedOn: yesterdayKey,
      });
      await addCalorieEntry({
        foodName: 'Yesterday Bowl',
        calories: 480,
        protein: 32,
        carbs: 42,
        fats: 16,
        fiber: 7,
        mealType: 'lunch',
        consumedOn: yesterdayKey,
      });

      const yesterdayRow = await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [habitId, yesterdayKey],
      );
      expect(yesterdayRow?.count).toBe(2);

      // Today's effective target IS 1 without a unit, so two entries today still cap at 1.
      await addCalorieEntry({
        foodName: 'Today Oats',
        calories: 320,
        protein: 12,
        carbs: 54,
        fats: 6,
        fiber: 8,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });
      await addCalorieEntry({
        foodName: 'Today Lunch',
        calories: 480,
        protein: 32,
        carbs: 42,
        fats: 16,
        fiber: 7,
        mealType: 'lunch',
        consumedOn: todayKey,
      });
      const todayRow = await db.getFirstAsync<{ count: number }>(
        'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
        [habitId, todayKey],
      );
      expect(todayRow?.count).toBe(1);
    } finally {
      await db.closeAsync();
    }
  });

  it('Codex P2 #2a: recovers stale breakfast credit before replaying dinner replacement when reconcileReversedSourceAction throws during updateCalorieEntry', async () => {
    const db = await freshDatabase();
    let reconcileSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, updateCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const breakfastHabitId = await addHabit('Breakfast Habit', 2);
      const dinnerHabitId = await addHabit('Dinner Habit', 2);
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';

      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2_bfast', 'active', 'one_way', 'calories', 'calorie_log', 'breakfast', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL),
                ('lrule_p2_dinner', 'active', 'one_way', 'calories', 'calorie_log', 'dinner', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
        [
          breakfastHabitId,
          ruleCreatedAt,
          ruleCreatedAt,
          dinnerHabitId,
          ruleCreatedAt,
          ruleCreatedAt,
        ],
      );

      const entryId = await addCalorieEntry({
        foodName: 'Eggs & Toast',
        calories: 320,
        protein: 20,
        carbs: 28,
        fats: 14,
        fiber: 3,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });

      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [breakfastHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);

      // Simulate reconciliation throwing/crashing after updateCalorieEntry commits.
      reconcileSpy = vi
        .spyOn(linkedActionsEngine, 'reconcileReversedSourceAction')
        .mockRejectedValueOnce(new Error('simulated crash during calorie edit reconciliation'));

      const status = await updateCalorieEntry(entryId, {
        foodName: 'Eggs & Toast',
        protein: 20,
        carbs: 28,
        fats: 14,
        fiber: 3,
        mealType: 'dinner',
        consumedOn: todayKey,
      });
      expect(status).toBe('updated');
      reconcileSpy.mockRestore();
      reconcileSpy = null;

      // Immediately after the crash window: breakfast is still credited and dinner has not run yet.
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [breakfastHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [dinnerHabitId, todayKey],
        ),
      ).toBeNull();

      // Startup recovery must reverse the stale breakfast credit first and apply dinner once.
      const report = await recoverPendingLinkedActions();
      expect(report.failedEvents).toBe(0);
      expect(report.replayedEvents).toBeGreaterThanOrEqual(2);

      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [breakfastHabitId, todayKey],
        ),
      ).toBeNull();
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [dinnerHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);

      const executions = await db.getAllAsync<{ target_entity_id: string; status: string }>(
        'SELECT target_entity_id, status FROM linked_action_executions ORDER BY created_at ASC',
      );
      expect(executions).toEqual([
        { target_entity_id: breakfastHabitId, status: 'reversed' },
        { target_entity_id: dinnerHabitId, status: 'applied' },
      ]);

      // Subsequent sweep is a strict no-op.
      const repeatReport = await recoverPendingLinkedActions();
      expect(repeatReport).toEqual({ replayedEvents: 0, skippedEvents: 0, failedEvents: 0 });
    } finally {
      reconcileSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2 #2b: pre-replay reversal frees binary habit cap on calorie consumed_on move and reverses deleted workout_logs', async () => {
    const db = await freshDatabase();
    let reconcileSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, updateCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { addRoutine, completeRoutine } = await import('@/features/workout/workout.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { addLocalDays, toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const yesterdayKey = addLocalDays(todayKey, -1);

      // Binary (1/day) habit credited on todayKey regardless of calorie consumed_on.
      const binaryCalHabitId = await addHabit('Logged Any Meal Today', 1);
      const workoutHabitId = await addHabit('Workout Streak', 2);
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';

      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2_bin_cal', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"today"}', ?, ?, NULL)`,
        [binaryCalHabitId, ruleCreatedAt, ruleCreatedAt],
      );

      await addRoutine('Strength Session', '');
      const routine = (await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_routines'))!;
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routine.id,
        rules: [
          {
            triggerType: 'workout.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: workoutHabitId,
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

      const entryId = await addCalorieEntry({
        foodName: 'Lunch Bowl',
        calories: 400,
        protein: 30,
        carbs: 40,
        fats: 12,
        fiber: 6,
        mealType: 'lunch',
        consumedOn: todayKey,
      });
      const workoutRes = await completeRoutine(routine.id);

      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [binaryCalHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [workoutHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);

      // 1) Move calorie entry date while reconcile throws; binary habit must remain count = 1 (not wiped to 0).
      reconcileSpy = vi
        .spyOn(linkedActionsEngine, 'reconcileReversedSourceAction')
        .mockRejectedValueOnce(new Error('simulated crash during date move reconciliation'));
      await updateCalorieEntry(entryId, {
        foodName: 'Lunch Bowl',
        protein: 30,
        carbs: 40,
        fats: 12,
        fiber: 6,
        mealType: 'lunch',
        consumedOn: yesterdayKey,
      });
      reconcileSpy.mockRestore();
      reconcileSpy = null;

      // 2) Hard-delete workout log directly (simulating crash after commit, before post-commit reversal).
      await db.runAsync('DELETE FROM workout_logs WHERE id = ?', [workoutRes.logId!]);

      const report = await recoverPendingLinkedActions();
      expect(report.failedEvents).toBe(0);
      expect(report.replayedEvents).toBeGreaterThanOrEqual(3);

      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [binaryCalHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [workoutHabitId, todayKey],
        ),
      ).toBeNull();
    } finally {
      reconcileSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex R3 P2 #1: persists appliedDelta and creditedDateKey inside the habit transaction before afterEffectBeforeFinalize', async () => {
    const db = await freshDatabase();
    let processSpy: { mockRestore: () => void } | null = null;
    try {
      const { addTodo, completeTodo, setTodoCompletionState } =
        await import('@/features/todos/todos.data');
      const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const targetHabitId = await addHabit('Read Pages', 8);
      await incrementHabit(targetHabitId, todayKey);
      await incrementHabit(targetHabitId, todayKey); // 2/8 baseline

      const incrementHabitId = await addHabit('Pushups', 10);
      await incrementHabit(incrementHabitId, todayKey);
      await incrementHabit(incrementHabitId, todayKey); // 2/10 baseline

      const todoEnsureId = await addTodo({ title: 'Finish reading target' });
      const todoIncId = await addTodo({ title: 'Do bonus pushups' });

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoEnsureId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: targetHabitId,
              effect: {
                kind: 'progress',
                type: 'habit.ensure_daily_target',
                minimumCount: 'target_per_day',
                dateStrategy: 'source_date',
              },
            },
          },
        ],
      });
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoIncId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: incrementHabitId,
              effect: {
                kind: 'progress',
                type: 'habit.increment',
                amount: 3,
                dateStrategy: 'source_date',
              },
            },
          },
        ],
      });

      // Simulate process exit immediately after the habit adapter transaction
      // commits (`afterEffectBeforeFinalize`), before post-commit engine
      // bookkeeping runs.
      processSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          const crashingEngine = new engineModule.LinkedActionsEngine({
            afterEffectBeforeFinalize: () => {
              throw new engineModule.LinkedActionCrashError(
                'simulated crash at afterEffectBeforeFinalize',
              );
            },
          });
          return crashingEngine.processSourceAction(input, mode);
        });

      const ensureResult = await completeTodo(todoEnsureId);
      expect(ensureResult.linkedActionsError).toEqual(expect.any(String));
      const incResult = await completeTodo(todoIncId);
      expect(incResult.linkedActionsError).toEqual(expect.any(String));

      processSpy.mockRestore();
      processSpy = null;

      // Both habits were updated in SQLite (2->8 and 2->5).
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [targetHabitId, todayKey],
          )
        )?.count,
      ).toBe(8);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [incrementHabitId, todayKey],
          )
        )?.count,
      ).toBe(5);

      // Even before post-commit engine finalization ran, BOTH execution rows are
      // already terminal ('applied') AND persist exact appliedDelta + creditedDateKey.
      const execRows = await db.getAllAsync<{
        effect_type: string;
        status: string;
        notice_payload: string | null;
      }>(
        'SELECT effect_type, status, notice_payload FROM linked_action_executions ORDER BY created_at ASC',
      );
      expect(execRows).toHaveLength(2);
      const ensureExec = execRows.find((r) => r.effect_type === 'habit.ensure_daily_target')!;
      const incExec = execRows.find((r) => r.effect_type === 'habit.increment')!;
      expect(ensureExec.status).toBe('applied');
      expect(JSON.parse(ensureExec.notice_payload!)).toEqual({
        appliedDelta: 6,
        creditedDateKey: todayKey,
      });
      expect(incExec.status).toBe('applied');
      expect(JSON.parse(incExec.notice_payload!)).toEqual({
        appliedDelta: 3,
        creditedDateKey: todayKey,
      });

      // Startup recovery treats both terminal receipts as settled (no double-apply).
      const recoveryReport = await recoverPendingLinkedActions();
      expect(recoveryReport).toEqual({ replayedEvents: 0, skippedEvents: 0, failedEvents: 0 });

      // Duplicate replay of the persisted event does not crash on partial notice_payload.
      const ensureEvent = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM linked_action_events WHERE source_entity_id = ?',
        [todoEnsureId],
      );
      const { getLinkedActionEvent } = await import('@/core/linked-actions/linkedActions.data');
      const dupReplay = await engineModule.linkedActionsEngine.processSourceAction(
        (await getLinkedActionEvent(ensureEvent!.id))!,
      );
      expect(dupReplay.effects[0]).toMatchObject({
        status: 'duplicate',
        notice: null,
      });

      // Reopening both todos reverses the exact persisted deltas (8->2 and 5->2, not 7/8 or 4/10).
      await setTodoCompletionState(todoEnsureId, 0);
      await setTodoCompletionState(todoIncId, 0);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [targetHabitId, todayKey],
          )
        )?.count,
      ).toBe(2);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [incrementHabitId, todayKey],
          )
        )?.count,
      ).toBe(2);
      const afterReversal = await db.getAllAsync<{ status: string }>(
        'SELECT status FROM linked_action_executions',
      );
      expect(afterReversal.every((r) => r.status === 'reversed')).toBe(true);
    } finally {
      processSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex R3 P2 #2: startup recovery sweeps stale habit.completed_for_day reversals after decrementHabit reconciliation throws', async () => {
    const db = await freshDatabase();
    let reconcileSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit, decrementHabit, incrementHabit } =
        await import('@/features/habits/habits.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habitAId = await addHabit('Habit A Source', 1);
      const habitBId = await addHabit('Habit B Target', 3);

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitAId,
        rules: [
          {
            triggerType: 'habit.completed_for_day',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: habitBId,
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

      // Complete Habit A -> triggers linked habit.increment on Habit B (count = 1).
      await incrementHabit(habitAId, todayKey);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, todayKey],
          )
        )?.count,
      ).toBe(1);

      // Decrement Habit A below target while reconcileReversedSourceAction throws.
      reconcileSpy = vi
        .spyOn(linkedActionsEngine, 'reconcileReversedSourceAction')
        .mockRejectedValueOnce(new Error('simulated crash during habit decrement reversal'));
      expect(await decrementHabit(habitAId, todayKey)).toBe(0);
      reconcileSpy.mockRestore();
      reconcileSpy = null;

      // Immediately after the interrupted decrement: Habit B still holds 1 and execution is 'applied'.
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, todayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        (await db.getFirstAsync<{ status: string }>('SELECT status FROM linked_action_executions'))
          ?.status,
      ).toBe('applied');

      // Startup recovery sweeps the stale habit.completed_for_day execution and reverses Habit B 1 -> 0.
      const report = await recoverPendingLinkedActions();
      expect(report).toMatchObject({ failedEvents: 0 });
      expect(report.replayedEvents).toBeGreaterThanOrEqual(1);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitBId, todayKey],
        ),
      ).toBeNull();
      expect(
        (await db.getFirstAsync<{ status: string }>('SELECT status FROM linked_action_executions'))
          ?.status,
      ).toBe('reversed');

      // Subsequent sweep is a strict no-op; re-completing Habit A applies once again.
      expect(await recoverPendingLinkedActions()).toEqual({
        replayedEvents: 0,
        skippedEvents: 0,
        failedEvents: 0,
      });
      await incrementHabit(habitAId, todayKey);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, todayKey],
          )
        )?.count,
      ).toBe(1);
    } finally {
      reconcileSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex R3 P2 #3: logWorkoutSession attributes workout.completed to input.endedAt day rather than save-time now', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addRoutine, logWorkoutSession } = await import('@/features/workout/workout.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { addLocalDays, parseLocalDateKey, toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const yesterdayKey = addLocalDays(todayKey, -1);
      const yesterdayEnd = parseLocalDateKey(yesterdayKey);
      yesterdayEnd.setHours(12, 0, 0, 0);
      const yesterdayEndedAt = yesterdayEnd.toISOString();
      const yesterdayStartedAt = new Date(yesterdayEnd.getTime() - 30 * 60 * 1000).toISOString();

      const habitId = await addHabit('Train Consistently', 3);
      await db.runAsync(
        `UPDATE habits SET created_at = '2026-01-01T00:00:00.000Z', rule_history = ? WHERE id = ?`,
        [
          JSON.stringify([
            {
              effective_from_date: '2026-01-01',
              weekdays: [1, 2, 3, 4, 5, 6, 7],
              target_per_day: 3,
            },
          ]),
          habitId,
        ],
      );

      await addRoutine('Late Evening Lift', '');
      const routine = (await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_routines'))!;
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routine.id,
        rules: [
          {
            triggerType: 'workout.completed',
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

      const directResult = await logWorkoutSession({
        routineId: routine.id,
        exercises: [{ exerciseName: 'Squat', setsCompleted: 3 }],
        startedAt: yesterdayStartedAt,
        endedAt: yesterdayEndedAt,
      });
      expect(directResult.status).toBe('applied');

      const directEvent = await db.getFirstAsync<{ occurred_at: string; source_date_key: string }>(
        'SELECT occurred_at, source_date_key FROM linked_action_events WHERE source_record_id = ?',
        [directResult.logId!],
      );
      expect(directEvent).toEqual({
        occurred_at: yesterdayEndedAt,
        source_date_key: yesterdayKey,
      });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, yesterdayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitId, todayKey],
        ),
      ).toBeNull();

      // Also verify crash-recovery path after a post-commit dispatch failure keeps yesterday's date.
      const yesterdayStart2 = new Date(yesterdayEnd.getTime() - 90 * 60 * 1000).toISOString();
      const yesterdayEnd2 = new Date(yesterdayEnd.getTime() - 60 * 60 * 1000).toISOString();
      dispatchSpy = vi
        .spyOn(linkedActionsEngine, 'processSourceAction')
        .mockRejectedValueOnce(new Error('simulated crash before workout dispatch'));
      const crashResult = await logWorkoutSession({
        routineId: routine.id,
        exercises: [{ exerciseName: 'Deadlift', setsCompleted: 2 }],
        startedAt: yesterdayStart2,
        endedAt: yesterdayEnd2,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;
      expect(crashResult.status).toBe('applied');

      const report = await recoverPendingLinkedActions();
      expect(report).toMatchObject({ replayedEvents: 1, failedEvents: 0 });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitId, yesterdayKey],
          )
        )?.count,
      ).toBe(2);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitId, todayKey],
        ),
      ).toBeNull();
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2 #1: aborts cancelled running habit effects without overwriting skipped execution or mutating completions/outbox', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit, ensureHabitDailyTargetFromLinkedAction, incrementHabitFromLinkedAction } =
        await import('@/features/habits/habits.data');
      const { addCalorieEntry, deleteCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { getLinkedActionEvent } = await import('@/core/linked-actions/linkedActions.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habit1Id = await addHabit('Habit 1 First Rule', 2);
      const habit2Id = await addHabit('Habit 2 Second Rule', 2);
      const habit1bId = await addHabit('Habit 1b Engine Race', 2);
      const habit2bId = await addHabit('Habit 2b Engine Race', 2);

      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2_race_1', 'active', 'one_way', 'calories', 'calorie_log', 'breakfast', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL),
                ('lrule_p2_race_2', 'active', 'one_way', 'calories', 'calorie_log', 'breakfast', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z', NULL),
                ('lrule_p2_race_b1', 'active', 'one_way', 'calories', 'calorie_log', 'lunch', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL),
                ('lrule_p2_race_b2', 'active', 'one_way', 'calories', 'calorie_log', 'lunch', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z', NULL)`,
        [habit1Id, habit2Id, habit1bId, habit2bId],
      );

      // Part A: Rule 1 applies, Rule 2 is claimed ('running'), then source is deleted so Rule 2 is marked 'skipped'.
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockRejectedValueOnce(new Error('pause before dispatch'));

      const entry1Id = await addCalorieEntry({
        foodName: 'Breakfast Race',
        calories: 300,
        protein: 20,
        carbs: 30,
        fats: 10,
        fiber: 4,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      const event1Row = (await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM linked_action_events WHERE source_record_id = ?',
        [entry1Id],
      ))!;
      const event1 = (await getLinkedActionEvent(event1Row.id))!;

      const interruptedEngine = new engineModule.LinkedActionsEngine({
        beforeEffect: (_executionId, plan) => {
          if (plan.rule.id === 'lrule_p2_race_2') {
            throw new engineModule.LinkedActionCrashError('pause while rule 2 is running');
          }
        },
      });
      await expect(interruptedEngine.processSourceAction(event1)).rejects.toThrow(
        'pause while rule 2 is running',
      );

      const rule2BeforeDelete = (await db.getFirstAsync<{ id: string; status: string }>(
        'SELECT id, status FROM linked_action_executions WHERE rule_id = ? AND source_event_id = ?',
        ['lrule_p2_race_2', event1.eventId],
      ))!;
      expect(rule2BeforeDelete.status).toBe('running');
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habit1Id, todayKey],
          )
        )?.count,
      ).toBe(1);

      expect(await deleteCalorieEntry(entry1Id)).toBe('deleted');

      const rule2AfterDelete = (await db.getFirstAsync<{
        id: string;
        status: string;
        error_message: string | null;
      }>('SELECT id, status, error_message FROM linked_action_executions WHERE id = ?', [
        rule2BeforeDelete.id,
      ]))!;
      expect(rule2AfterDelete).toEqual({
        id: rule2BeforeDelete.id,
        status: 'skipped',
        error_message: 'source_deleted',
      });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habit1Id, todayKey],
        ),
      ).toBeNull();

      const outboxBeforeLateCall = (await db.getFirstAsync<{ n: number }>(
        "SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'habit_completions'",
      ))!;

      // Direct call to incrementHabitFromLinkedAction with Rule 2's cancelled executionId must abort cleanly.
      const lateIncrement = await incrementHabitFromLinkedAction({
        habitId: habit2Id,
        amount: 1,
        dateKey: todayKey,
        executionId: rule2BeforeDelete.id,
      });
      expect(lateIncrement).toMatchObject({
        status: 'skipped',
        applied: false,
        reason: 'source_cancelled',
      });

      // Same atomic guard applies to ensureHabitDailyTargetFromLinkedAction.
      const lateEnsure = await ensureHabitDailyTargetFromLinkedAction({
        habitId: habit2Id,
        minimumCount: 1,
        dateKey: todayKey,
        executionId: rule2BeforeDelete.id,
      });
      expect(lateEnsure).toMatchObject({
        status: 'skipped',
        applied: false,
        reason: 'source_cancelled',
      });

      expect(
        await db.getFirstAsync<{ status: string; error_message: string | null }>(
          'SELECT status, error_message FROM linked_action_executions WHERE id = ?',
          [rule2BeforeDelete.id],
        ),
      ).toEqual({ status: 'skipped', error_message: 'source_deleted' });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habit2Id],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ n: number }>(
          "SELECT COUNT(*) AS n FROM sync_outbox WHERE entity = 'habit_completions'",
        ),
      ).toEqual(outboxBeforeLateCall);

      // Part B: Full LinkedActionsEngine dispatch where source deletion happens mid-loop in beforeEffect for Rule 2.
      const notices: string[] = [];
      let dispatchResult: Awaited<
        ReturnType<typeof engineModule.linkedActionsEngine.processSourceAction>
      > | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          const raceEngine = new engineModule.LinkedActionsEngine({
            onNotice: (notice) => {
              notices.push(notice.payload.message);
            },
            beforeEffect: async (_executionId, plan) => {
              if (plan.rule.id === 'lrule_p2_race_b2') {
                await deleteCalorieEntry(plan.sourceEvent.sourceRecordId!);
              }
            },
          });
          dispatchResult = await raceEngine.processSourceAction(input, mode);
          return dispatchResult;
        });

      const entry2Id = await addCalorieEntry({
        foodName: 'Lunch Race',
        calories: 500,
        protein: 35,
        carbs: 45,
        fats: 15,
        fiber: 6,
        mealType: 'lunch',
        consumedOn: todayKey,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(dispatchResult).not.toBeNull();
      expect(dispatchResult!.effects).toHaveLength(2);
      expect(dispatchResult!.effects[0]).toMatchObject({
        ruleId: 'lrule_p2_race_b1',
        status: 'applied',
      });
      expect(dispatchResult!.effects[1]).toMatchObject({
        ruleId: 'lrule_p2_race_b2',
        status: 'skipped',
        reason: 'source_cancelled',
        notice: null,
      });
      expect(notices).toHaveLength(1);
      expect(notices[0]).toContain('Habit 1b Engine Race');

      const event2Row = (await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM linked_action_events WHERE source_record_id = ?',
        [entry2Id],
      ))!;
      const bExecutions = await db.getAllAsync<{
        rule_id: string;
        status: string;
        error_message: string | null;
      }>(
        'SELECT rule_id, status, error_message FROM linked_action_executions WHERE source_event_id = ? ORDER BY created_at ASC',
        [event2Row.id],
      );
      expect(bExecutions).toEqual([
        { rule_id: 'lrule_p2_race_b1', status: 'reversed', error_message: null },
        { rule_id: 'lrule_p2_race_b2', status: 'skipped', error_message: 'source_deleted' },
      ]);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habit1bId],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habit2bId],
        ),
      ).toBeNull();
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2 #2: deleteHabit immediately reverses applied linked Habit B across all dates including >7 days ago', async () => {
    const db = await freshDatabase();
    const realNow = new Date();
    realNow.setHours(12, 0, 0, 0);
    const twentyDaysAgo = new Date(realNow.getTime() - 20 * 24 * 60 * 60 * 1000);
    twentyDaysAgo.setHours(12, 0, 0, 0);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { addHabit, deleteHabit, incrementHabit } =
        await import('@/features/habits/habits.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      vi.setSystemTime(twentyDaysAgo);
      const olderDateKey = toDateKey(twentyDaysAgo);
      const habitAId = await addHabit('Habit A Source', 1);
      const habitBId = await addHabit('Habit B Target', 3);

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitAId,
        rules: [
          {
            triggerType: 'habit.completed_for_day',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: habitBId,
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

      // Complete Habit A 20 days ago (outside the 7-day startup sweep window) -> Habit B increments to 1.
      await incrementHabit(habitAId, olderDateKey);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, olderDateKey],
          )
        )?.count,
      ).toBe(1);

      // Advance 20 days to today and complete Habit A again -> Habit B increments to 1 on today too.
      vi.setSystemTime(realNow);
      const todayKey = toDateKey(realNow);
      expect(await recoverPendingLinkedActions()).toEqual({
        replayedEvents: 0,
        skippedEvents: 0,
        failedEvents: 0,
      });

      await incrementHabit(habitAId, todayKey);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, todayKey],
          )
        )?.count,
      ).toBe(1);

      // Delete Habit A -> must immediately reverse Habit B back to 0 across ALL dates (including 20 days ago).
      await deleteHabit(habitAId);

      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitBId, olderDateKey],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitBId, todayKey],
        ),
      ).toBeNull();

      const executions = await db.getAllAsync<{ status: string }>(
        'SELECT status FROM linked_action_executions ORDER BY created_at ASC',
      );
      expect(executions).toHaveLength(2);
      expect(executions.every((row) => row.status === 'reversed')).toBe(true);

      // Repeated delete remains an idempotent no-op.
      await deleteHabit(habitAId);
    } finally {
      vi.useRealTimers();
      await db.closeAsync();
    }
  });

  it('Codex P2 #3: deleting calorie entry during rule 1 afterEffectBeforeFinalize (and beforeEffect) cancels not-yet-created sibling rule 2', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, deleteCalorieEntry } =
        await import('@/features/calories/calories.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';

      const habitAId = await addHabit('Habit A Sibling Cancel', 3, 'anytime');
      const habitBId = await addHabit('Habit B Sibling Cancel', 3, 'anytime');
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
          'lrule_p2_sibling_1',
          habitAId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          ruleCreatedAt,
          ruleCreatedAt,
          'lrule_p2_sibling_2',
          habitBId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          '2026-01-01T00:00:01.000Z',
          '2026-01-01T00:00:01.000Z',
        ],
      );

      // Part A: Delete calorie entry in rule 1's afterEffectBeforeFinalize hook
      // (rule 1 is already applied; rule 2 has NOT yet created an execution).
      const noticesA: string[] = [];
      let resultA: Awaited<
        ReturnType<typeof engineModule.linkedActionsEngine.processSourceAction>
      > | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          const raceEngine = new engineModule.LinkedActionsEngine({
            onNotice: (notice) => {
              noticesA.push(notice.payload.message);
            },
            afterEffectBeforeFinalize: async (_executionId, plan) => {
              if (plan.rule.id === 'lrule_p2_sibling_1') {
                await deleteCalorieEntry(plan.sourceEvent.sourceRecordId!);
              }
            },
          });
          resultA = await raceEngine.processSourceAction(input, mode);
          return resultA;
        });

      const entryAId = await addCalorieEntry({
        foodName: 'Sibling Cancel A',
        calories: 400,
        protein: 30,
        carbs: 40,
        fats: 12,
        fiber: 5,
        mealType: 'lunch',
        consumedOn: todayKey,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(resultA).not.toBeNull();
      expect(resultA!.effects).toHaveLength(2);
      expect(resultA!.effects[0]).toMatchObject({
        ruleId: 'lrule_p2_sibling_1',
        status: 'applied',
      });
      expect(resultA!.effects[1]).toMatchObject({
        ruleId: 'lrule_p2_sibling_2',
        status: 'skipped',
        reason: 'source_deleted',
        notice: null,
      });
      expect(noticesA).toHaveLength(1);
      expect(noticesA[0]).toContain('Habit A Sibling Cancel');

      // Rule 1's habit was reversed to 0, and rule 2's habit was NEVER credited.
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitAId],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitBId],
        ),
      ).toBeNull();

      const eventARow = (await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM linked_action_events WHERE source_record_id = ?',
        [entryAId],
      ))!;
      const execsA = await db.getAllAsync<{
        rule_id: string;
        status: string;
        error_message: string | null;
      }>(
        'SELECT rule_id, status, error_message FROM linked_action_executions WHERE source_event_id = ? ORDER BY rule_id ASC',
        [eventARow.id],
      );
      expect(execsA).toEqual([
        { rule_id: 'lrule_p2_sibling_1', status: 'reversed', error_message: null },
        { rule_id: 'lrule_p2_sibling_2', status: 'skipped', error_message: 'source_deleted' },
      ]);

      // Part B: Delete calorie entry in rule 1's beforeEffect hook
      // (no terminal execution exists yet, so settlement deletes non-terminal
      // executions and retains the event row as a cancelled tombstone).
      const noticesB: string[] = [];
      let resultB: Awaited<
        ReturnType<typeof engineModule.linkedActionsEngine.processSourceAction>
      > | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          const raceEngine = new engineModule.LinkedActionsEngine({
            onNotice: (notice) => {
              noticesB.push(notice.payload.message);
            },
            beforeEffect: async (_executionId, plan) => {
              if (plan.rule.id === 'lrule_p2_sibling_1') {
                await deleteCalorieEntry(plan.sourceEvent.sourceRecordId!);
              }
            },
          });
          resultB = await raceEngine.processSourceAction(input, mode);
          return resultB;
        });

      const entryBId = await addCalorieEntry({
        foodName: 'Sibling Cancel B',
        calories: 350,
        protein: 25,
        carbs: 35,
        fats: 10,
        fiber: 4,
        mealType: 'dinner',
        consumedOn: todayKey,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(resultB).not.toBeNull();
      expect(resultB!.effects).toHaveLength(2);
      expect(resultB!.effects[0]).toMatchObject({
        ruleId: 'lrule_p2_sibling_1',
        status: 'skipped',
        reason: 'source_cancelled',
        notice: null,
      });
      expect(resultB!.effects[1]).toMatchObject({
        ruleId: 'lrule_p2_sibling_2',
        status: 'skipped',
        reason: 'source_cancelled',
        notice: null,
      });
      expect(noticesB).toHaveLength(0);

      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitAId],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ?',
          [habitBId],
        ),
      ).toBeNull();
      const eventBRow = await db.getFirstAsync<{ id: string; payload: string }>(
        'SELECT id, payload FROM linked_action_events WHERE source_record_id = ?',
        [entryBId],
      );
      expect(eventBRow).not.toBeNull();
      expect(JSON.parse(eventBRow!.payload)).toMatchObject({
        _cancelledReason: 'source_deleted',
      });
      const { listPendingRecoveryLinkedActionEvents } =
        await import('@/core/linked-actions/linkedActions.data');
      const pendingAfterCancelB = await listPendingRecoveryLinkedActionEvents(
        '2020-01-01T00:00:00.000Z',
      );
      expect(pendingAfterCancelB.some((event) => event.eventId === eventBRow!.id)).toBe(false);
      expect(
        await db.getAllAsync<{ id: string }>(
          'SELECT id FROM linked_action_executions WHERE source_event_id = ?',
          [resultB!.sourceEvent.eventId],
        ),
      ).toEqual([]);
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2-A: deleting a calorie entry after correction commit but before replacement dispatch never credits the target habit', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, deleteCalorieEntry, updateCalorieEntry } =
        await import('@/features/calories/calories.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');
      const { listPendingRecoveryLinkedActionEvents } =
        await import('@/core/linked-actions/linkedActions.data');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = toDateKey(yesterday);
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';

      const targetHabitId = await addHabit('Calorie Correction Race Habit', 3, 'anytime');
      await db.runAsync(
        `UPDATE habits SET created_at = ?, rule_history = '[]', lifecycle_history = '[]'`,
        [ruleCreatedAt],
      );

      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2a_cal', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL)`,
        [
          targetHabitId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          ruleCreatedAt,
          ruleCreatedAt,
        ],
      );

      // Step 1: Log calorie entry on yesterday -> habit credited to 1 on yesterday.
      const entryId = await addCalorieEntry({
        foodName: 'Correction Race Bowl',
        calories: 420,
        protein: 32,
        carbs: 44,
        fats: 12,
        fiber: 6,
        mealType: 'lunch',
        consumedOn: yesterdayKey,
      });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [targetHabitId, yesterdayKey],
          )
        )?.count,
      ).toBe(1);

      // Step 2: Intercept updateCalorieEntry's replacement processSourceAction dispatch
      // and delete the calorie entry RIGHT BEFORE replacement dispatch executes
      // (after the correction transaction committed and reconciled the old credit).
      const originalProcess = engineModule.linkedActionsEngine.processSourceAction.bind(
        engineModule.linkedActionsEngine,
      );
      let replacementEventId: string | null = null;
      let replacementResult: Awaited<ReturnType<typeof originalProcess>> | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          replacementEventId = input.eventId ?? null;
          // Delete entry after correction commit & reconciliation, before replacement dispatch.
          expect(await deleteCalorieEntry(entryId)).toBe('deleted');
          replacementResult = await originalProcess(input, mode);
          return replacementResult;
        });

      const updateStatus = await updateCalorieEntry(entryId, {
        foodName: 'Correction Race Bowl',
        protein: 32,
        carbs: 44,
        fats: 12,
        fiber: 6,
        mealType: 'dinner',
        consumedOn: todayKey,
      });
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(updateStatus).toBe('updated');
      expect(replacementEventId).not.toBeNull();
      expect(replacementResult).not.toBeNull();
      expect(replacementResult!.effects).toHaveLength(1);
      expect(replacementResult!.effects[0]).toMatchObject({
        ruleId: 'lrule_p2a_cal',
        status: 'skipped',
        reason: 'source_deleted',
        notice: null,
      });

      // Target habit must remain at count 0 on BOTH dates (never credited for deleted entry).
      expect(
        await db.getAllAsync<{ date_key: string; count: number }>(
          'SELECT date_key, count FROM habit_completions WHERE habit_id = ?',
          [targetHabitId],
        ),
      ).toEqual([]);

      // Replacement event is retained as a cancelled tombstone with zero executions
      // and is ignored by startup recovery.
      const replacementEventRow = await db.getFirstAsync<{ id: string; payload: string }>(
        'SELECT id, payload FROM linked_action_events WHERE id = ?',
        [replacementEventId!],
      );
      expect(replacementEventRow).not.toBeNull();
      expect(JSON.parse(replacementEventRow!.payload)).toMatchObject({
        _cancelledReason: 'source_deleted',
      });
      expect(
        await db.getAllAsync<{ id: string }>(
          'SELECT id FROM linked_action_executions WHERE source_event_id = ?',
          [replacementEventId!],
        ),
      ).toEqual([]);
      const pending = await listPendingRecoveryLinkedActionEvents('2020-01-01T00:00:00.000Z');
      expect(pending.some((event) => event.eventId === replacementEventId)).toBe(false);

      expect(await recoverPendingLinkedActions()).toEqual({
        replayedEvents: 0,
        skippedEvents: 0,
        failedEvents: 0,
      });
      expect(
        await db.getAllAsync<{ date_key: string; count: number }>(
          'SELECT date_key, count FROM habit_completions WHERE habit_id = ?',
          [targetHabitId],
        ),
      ).toEqual([]);
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2-B: reopening a todo while sibling rule 2 is pending/running does not block rule 2 on genuine re-completion', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addTodo, completeTodo, setTodoCompletionState } =
        await import('@/features/todos/todos.data');
      const { addHabit } = await import('@/features/habits/habits.data');
      const { getLinkedActionEvent } = await import('@/core/linked-actions/linkedActions.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';

      const habitAId = await addHabit('Todo Reopen Habit A', 3, 'anytime');
      const habitBId = await addHabit('Todo Reopen Habit B', 3, 'anytime');
      await db.runAsync(
        `UPDATE habits SET created_at = ?, rule_history = '[]', lifecycle_history = '[]'`,
        [ruleCreatedAt],
      );

      const todoId = await addTodo({ title: 'Two-rule reopenable todo' });
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2b_1', 'active', 'one_way', 'todos', 'todo', ?, 'todo.completed',
                 'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL),
                ('lrule_p2b_2', 'active', 'one_way', 'todos', 'todo', ?, 'todo.completed',
                 'habits', 'habit', ?, 'habit.increment', ?, ?, ?, NULL)`,
        [
          todoId,
          habitAId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          ruleCreatedAt,
          ruleCreatedAt,
          todoId,
          habitBId,
          JSON.stringify({ amount: 1, dateStrategy: 'source_date' }),
          '2026-01-01T00:00:01.000Z',
          '2026-01-01T00:00:01.000Z',
        ],
      );

      // Step 1: Complete todo, but reopen it while rule 2 is running (after rule 1 applied).
      let firstEventId: string | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementation(async (input, mode) => {
          firstEventId = input.eventId ?? null;
          const raceEngine = new engineModule.LinkedActionsEngine({
            beforeEffect: async (_executionId, plan) => {
              if (plan.rule.id === 'lrule_p2b_2') {
                await setTodoCompletionState(todoId, 0);
              }
            },
          });
          return raceEngine.processSourceAction(input, mode);
        });

      await completeTodo(todoId);
      dispatchSpy.mockRestore();
      dispatchSpy = null;

      expect(firstEventId).not.toBeNull();
      // Rule 1 was reversed and rule 2 was marked skipped with source_reopened.
      const firstExecutions = await db.getAllAsync<{
        rule_id: string;
        status: string;
        error_message: string | null;
      }>(
        'SELECT rule_id, status, error_message FROM linked_action_executions WHERE source_event_id = ? ORDER BY rule_id ASC',
        [firstEventId!],
      );
      expect(firstExecutions).toEqual([
        { rule_id: 'lrule_p2b_1', status: 'reversed', error_message: null },
        { rule_id: 'lrule_p2b_2', status: 'skipped', error_message: 'source_reopened' },
      ]);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitAId, todayKey],
        ),
      ).toBeNull();
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitBId, todayKey],
        ),
      ).toBeNull();

      // Replaying the cancelled first event stays terminal (neither habit changes).
      const cancelledEvent = (await getLinkedActionEvent(firstEventId!))!;
      const replayCancelled =
        await engineModule.linkedActionsEngine.processSourceAction(cancelledEvent);
      expect(replayCancelled.effects[1]).toMatchObject({
        ruleId: 'lrule_p2b_2',
        status: 'skipped',
        reason: 'source_reopened',
      });
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitBId, todayKey],
        ),
      ).toBeNull();

      // Step 2: Genuinely re-complete the todo on the same day -> BOTH Habit A and Habit B must be credited to count 1!
      await completeTodo(todoId);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitAId, todayKey],
          )
        )?.count,
      ).toBe(1);
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [habitBId, todayKey],
          )
        )?.count,
      ).toBe(1);
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('Codex P2: propagates reversal-write failures so binary-habit calorie replacement is deferred until reversal succeeds (both live edit and recovery)', async () => {
    const db = await freshDatabase();
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, updateCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      // Binary habit (target_per_day = 1, unit = null) linked to ALL meal types (source_entity_id IS NULL).
      const binaryHabitId = await addHabit('Log Daily Meal', 1, 'anytime');
      const ruleCreatedAt = '2026-01-01T00:00:00.000Z';
      await db.runAsync(
        `UPDATE habits SET created_at = ?, rule_history = '[]', lifecycle_history = '[]' WHERE id = ?`,
        [ruleCreatedAt, binaryHabitId],
      );
      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_p2_binary_all_meals', 'active', 'one_way', 'calories', 'calorie_log', NULL, 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', ?, ?, NULL)`,
        [binaryHabitId, ruleCreatedAt, ruleCreatedAt],
      );

      // Step 1: Log breakfast -> binary habit reaches count = 1.
      const entryId = await addCalorieEntry({
        foodName: 'Oatmeal',
        calories: 300,
        protein: 10,
        carbs: 50,
        fats: 6,
        fiber: 8,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [binaryHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);

      // Step 2: Inject a real SQLite transient failure on habit_completions DELETE (the reversal write).
      await db.execAsync(`
        CREATE TEMP TRIGGER fail_binary_reversal_delete
        BEFORE DELETE ON habit_completions
        BEGIN
          SELECT RAISE(ABORT, 'simulated transient reversal write failure');
        END;
      `);

      // Update breakfast -> dinner while reversal write fails.
      // Primary calorie edit MUST succeed, and replacement dispatch MUST be deferred (not skipped as already_at_target).
      const status = await updateCalorieEntry(entryId, {
        foodName: 'Oatmeal',
        protein: 10,
        carbs: 50,
        fats: 6,
        fiber: 8,
        mealType: 'dinner',
        consumedOn: todayKey,
      });
      expect(status).toBe('updated');

      const executionsAfterEdit = await db.getAllAsync<{
        status: string;
        error_message: string | null;
      }>('SELECT status, error_message FROM linked_action_executions ORDER BY created_at ASC');
      // Only the original breakfast execution exists (still applied); dinner replacement was NOT prematurely executed/skipped.
      expect(executionsAfterEdit).toEqual([{ status: 'applied', error_message: null }]);

      // Step 3: Startup recovery while the reversal write is STILL failing must also defer the dinner replacement via failedStaleSourceKeys.
      const failedRecovery = await recoverPendingLinkedActions();
      expect(failedRecovery.failedEvents).toBeGreaterThanOrEqual(1);
      expect(failedRecovery.skippedEvents).toBeGreaterThanOrEqual(1);

      const executionsAfterFailedRecovery = await db.getAllAsync<{
        status: string;
        error_message: string | null;
      }>('SELECT status, error_message FROM linked_action_executions ORDER BY created_at ASC');
      expect(executionsAfterFailedRecovery).toEqual([{ status: 'applied', error_message: null }]);

      // Step 4: Clear the transient failure and run startup recovery cleanly.
      await db.execAsync('DROP TRIGGER fail_binary_reversal_delete;');

      const cleanRecovery = await recoverPendingLinkedActions();
      expect(cleanRecovery.failedEvents).toBe(0);
      expect(cleanRecovery.replayedEvents).toBeGreaterThanOrEqual(2);

      // Final binary habit count MUST be 1 (old breakfast reversed, dinner replacement applied — never 0).
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [binaryHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);

      const finalExecutions = await db.getAllAsync<{
        status: string;
        error_message: string | null;
      }>('SELECT status, error_message FROM linked_action_executions ORDER BY created_at ASC');
      expect(finalExecutions).toEqual([
        { status: 'reversed', error_message: null },
        { status: 'applied', error_message: null },
      ]);
    } finally {
      await db.execAsync('DROP TRIGGER IF EXISTS fail_binary_reversal_delete;').catch(() => {});
      await db.closeAsync();
    }
  });

  it('M5 audit fix #1: updateCalorieEntry excludes replacement event from post-commit reversal under concurrent recovery', async () => {
    const db = await freshDatabase();
    let reconcileSpy: { mockRestore: () => void } | null = null;
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addCalorieEntry, updateCalorieEntry } =
        await import('@/features/calories/calories.data');
      const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
      const { recoverPendingLinkedActions } =
        await import('@/core/linked-actions/linkedActions.recovery');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const breakfastHabitId = await addHabit('Breakfast Log', 2);
      const dinnerHabitId = await addHabit('Dinner Log', 2);

      await db.runAsync(
        `INSERT INTO linked_action_rules
           (id, status, direction_policy, source_feature, source_entity_type, source_entity_id, trigger_type,
            target_feature, target_entity_type, target_entity_id, effect_type, effect_payload, created_at, updated_at, deleted_at)
         VALUES ('lrule_m5_cal_bf', 'active', 'one_way', 'calories', 'calorie_log', 'breakfast', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', NULL),
                ('lrule_m5_cal_dn', 'active', 'one_way', 'calories', 'calorie_log', 'dinner', 'calorie.entry_logged',
                 'habits', 'habit', ?, 'habit.increment', '{"amount":1,"dateStrategy":"source_date"}', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z', NULL)`,
        [breakfastHabitId, dinnerHabitId],
      );

      const entryId = await addCalorieEntry({
        foodName: 'Chicken Bowl',
        calories: 500,
        protein: 40,
        carbs: 45,
        fats: 12,
        fiber: 6,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });

      // Simulate startup recovery running BETWEEN updateCalorieEntry's tx commit
      // and its post-commit reconcileReversedSourceAction call.
      const originalReconcile =
        linkedActionsEngine.reconcileReversedSourceAction.bind(linkedActionsEngine);
      reconcileSpy = vi
        .spyOn(linkedActionsEngine, 'reconcileReversedSourceAction')
        .mockImplementationOnce(async (input) => {
          // Concurrent recovery reverses old breakfast event and replays new dinner event to 'applied'.
          await recoverPendingLinkedActions();
          return originalReconcile(input);
        });

      const status = await updateCalorieEntry(entryId, {
        foodName: 'Chicken Bowl',
        protein: 40,
        carbs: 45,
        fats: 12,
        fiber: 6,
        mealType: 'dinner',
        consumedOn: todayKey,
      });
      expect(status).toBe('updated');

      // Breakfast habit must be reversed (null/0); Dinner habit MUST remain applied (count = 1), never wiped!
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [breakfastHabitId, todayKey],
        ),
      ).toBeNull();
      expect(
        (
          await db.getFirstAsync<{ count: number }>(
            'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
            [dinnerHabitId, todayKey],
          )
        )?.count,
      ).toBe(1);
    } finally {
      reconcileSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('M5 audit fix #2: non-habit linked effect aborts cleanly without committing target write when source is deleted in-flight', async () => {
    const db = await freshDatabase();
    let dispatchSpy: { mockRestore: () => void } | null = null;
    try {
      const { addTodo, completeTodo, removeTodo } = await import('@/features/todos/todos.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const engineModule = await import('@/core/linked-actions/linkedActions.engine');

      const sourceTodoId = await addTodo({ title: 'Source task deleted mid-flight' });
      const targetTodoId = await addTodo({ title: 'Target task must stay incomplete' });

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: sourceTodoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'todos',
              entityType: 'todo',
              entityId: targetTodoId,
              effect: {
                kind: 'binary',
                type: 'todo.complete',
              },
            },
          },
        ],
      });

      let dispatchResult: Awaited<
        ReturnType<typeof engineModule.linkedActionsEngine.processSourceAction>
      > | null = null;
      dispatchSpy = vi
        .spyOn(engineModule.linkedActionsEngine, 'processSourceAction')
        .mockImplementationOnce(async (input, mode) => {
          const raceEngine = new engineModule.LinkedActionsEngine({
            beforeEffect: async () => {
              // Source todo is deleted while the execution is 'running'.
              await removeTodo(sourceTodoId);
            },
          });
          dispatchResult = await raceEngine.processSourceAction(input, mode);
          return dispatchResult;
        });

      const completed = await completeTodo(sourceTodoId);
      expect(completed.linkedActionsError).toBeUndefined();
      expect(dispatchResult).not.toBeNull();
      expect(dispatchResult!.effects).toHaveLength(1);
      expect(dispatchResult!.effects[0]).toMatchObject({
        status: 'skipped',
        reason: 'source_cancelled',
        notice: null,
      });

      // Target todo MUST remain incomplete (0) because the source was deleted before target commit.
      expect(
        (
          await db.getFirstAsync<{ completed: number }>(
            'SELECT completed FROM todos WHERE id = ?',
            [targetTodoId],
          )
        )?.completed,
      ).toBe(0);
    } finally {
      dispatchSpy?.mockRestore();
      await db.closeAsync();
    }
  });

  it('M5 reward idempotency: undo and re-apply of a linked action never produces duplicate gamification_events rows', async () => {
    const db = await freshDatabase();
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addTodo, completeTodo, setTodoCompletionState } =
        await import('@/features/todos/todos.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { reconcileGamificationActivity } =
        await import('@/features/gamification/gamification.data');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habitId = await addHabit('Read Daily', 1);
      const todoId = await addTodo({ title: 'Finish chapter 1' });

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
        rules: [
          {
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

      await completeTodo(todoId);
      await reconcileGamificationActivity({ todayKey });

      // Reopen (reverses habit credit) and re-complete (re-applies habit credit), then reconcile again.
      await setTodoCompletionState(todoId, 0);
      await reconcileGamificationActivity({ todayKey });
      await completeTodo(todoId);
      await reconcileGamificationActivity({ todayKey });

      const todoAwards = await db.getAllAsync<{ id: string }>(
        "SELECT id FROM gamification_events WHERE event_kind = 'todo' AND date_key = ?",
        [todayKey],
      );
      const habitAwards = await db.getAllAsync<{ id: string }>(
        "SELECT id FROM gamification_events WHERE event_kind = 'habit' AND date_key = ?",
        [todayKey],
      );
      expect(todoAwards).toHaveLength(1);
      expect(habitAwards).toHaveLength(1);
    } finally {
      await db.closeAsync();
    }
  });
});
