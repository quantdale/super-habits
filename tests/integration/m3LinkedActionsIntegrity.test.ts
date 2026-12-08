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
});
