import { describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

describe('M1 Product Reset invariants & regressions (real SQLite)', () => {
  it('Task 3.3a: pre-reset Scope 10 portable backup with retired planning & reward rows validates and imports atomically', async () => {
    const source = await freshDatabase();
    const { exportPortableBackup } = await import('@/core/portable/portableExport');
    const now = '2026-10-17T12:00:00.000Z';

    await source.runAsync(
      `INSERT INTO projects (id, name, description, color, status, target_date, sort_order, created_at, updated_at, deleted_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'proj_1792195200000_aaaaaaaa',
        'Legacy Project',
        '',
        '#2563eb',
        'active',
        null,
        1,
        now,
        now,
        null,
        null,
      ],
    );
    await source.runAsync(
      `INSERT INTO goals (id, project_id, title, description, horizon, target_date, status, progress_percent, created_at, updated_at, deleted_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'goal_1792195200000_aaaaaaaa',
        'proj_1792195200000_aaaaaaaa',
        'Legacy Goal',
        '',
        'quarter',
        null,
        'active',
        40,
        now,
        now,
        null,
        null,
      ],
    );
    await source.runAsync(
      `INSERT INTO daily_plans (id, date_key, intention, top_todo_ids, top_todo_titles, focus_target_minutes, notes, reflection, energy_score, status, created_at, updated_at, deleted_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'dplan_1792195200000_aaaaaaaa',
        '2026-10-17',
        'Focus',
        '[]',
        '[]',
        60,
        '',
        '',
        4,
        'committed',
        now,
        now,
        null,
        null,
      ],
    );
    await source.runAsync(
      `INSERT INTO weekly_reviews (id, week_key, week_start_date, week_end_date, next_week_start_date, completed_at, status, summary_payload, plan_payload, reflection, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'wrev_1792195200000_aaaaaaaa',
        '2026-10-12',
        '2026-10-12',
        '2026-10-18',
        '2026-10-19',
        now,
        'completed',
        '{}',
        '{}',
        'Good week',
        now,
        now,
        null,
      ],
    );
    await source.runAsync(
      `INSERT INTO gamification_events (id, event_kind, source_key, date_key, xp, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        'gxp_1792195200000_aaaaaaaa',
        'quest',
        '2026-10-17:retired_custom_quest',
        '2026-10-17',
        15,
        now,
      ],
    );
    await source.runAsync(
      `INSERT INTO gamification_streak_freezes (date_key, saved_at) VALUES (?, ?)`,
      ['2026-10-18', '2026-10-19T12:00:00.000Z'],
    );
    await source.runAsync(
      `INSERT INTO gamification_quests (date_key, quest_id, completed_at) VALUES (?, ?, ?)`,
      ['2026-10-17', 'retired_custom_quest', now],
    );
    await source.runAsync(
      `INSERT INTO gamification_badges (badge_id, family, tier, unlocked_at, date_key) VALUES (?, ?, ?, ?, ?)`,
      ['retired_garden:2', 'retired_garden', 2, now, '2026-10-17'],
    );

    const exported = await exportPortableBackup();
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;

    const dest = await freshDatabase();
    const { confirmPortableImport, preparePortableImport } =
      await import('@/core/portable/portableImport');
    const prepared = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(prepared.status).toBe('ready');
    if (prepared.status !== 'ready') return;

    const confirmed = await confirmPortableImport({ file: prepared.file });
    expect(confirmed.status).toBe('restored');

    const projectCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM projects`,
    );
    const goalCount = await dest.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM goals`);
    const planCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM daily_plans`,
    );
    const reviewCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM weekly_reviews`,
    );
    const questCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_quests`,
    );
    const badgeCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_badges`,
    );
    const freezeCount = await dest.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_streak_freezes`,
    );

    expect(projectCount?.n).toBe(1);
    expect(goalCount?.n).toBe(1);
    expect(planCount?.n).toBe(1);
    expect(reviewCount?.n).toBe(1);
    expect(questCount?.n).toBe(1);
    expect(badgeCount?.n).toBe(1);
    expect(freezeCount?.n).toBe(1);
  });

  it('Task 3.3b: runtime gamification awards and housekeeping perform zero retired quest/badge/freeze/planning writes', async () => {
    const db = await freshDatabase();
    const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
    const { awardGamificationAction, runGamificationHousekeeping } =
      await import('@/features/gamification/gamification.data');
    const { toDateKey } = await import('@/lib/time');
    const today = toDateKey();
    const now = `${today}T10:00:00.000Z`;

    await db.runAsync(
      `INSERT INTO daily_plans (id, date_key, intention, top_todo_ids, top_todo_titles, focus_target_minutes, notes, reflection, energy_score, status, created_at, updated_at, deleted_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'dplan_1796724000000_bbbbbbbb',
        today,
        'Test',
        '[]',
        '[]',
        25,
        '',
        '',
        3,
        'committed',
        now,
        now,
        null,
        null,
      ],
    );
    await db.runAsync(
      `INSERT INTO weekly_reviews (id, week_key, week_start_date, week_end_date, next_week_start_date, completed_at, status, summary_payload, plan_payload, reflection, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'wrev_1796724000000_bbbbbbbb',
        '2026-12-07',
        '2026-12-07',
        '2026-12-13',
        '2026-12-14',
        now,
        'completed',
        '{}',
        '{}',
        '',
        now,
        now,
        null,
      ],
    );

    const habitId = await addHabit('Drink water', 1, 'anytime');
    await incrementHabit(habitId, today);
    await awardGamificationAction({ kind: 'habit', entityId: habitId, todayKey: today });
    await runGamificationHousekeeping({ todayKey: today });

    const quests = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_quests`,
    );
    const badges = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_badges`,
    );
    const freezes = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM gamification_streak_freezes`,
    );
    const retiredEvents = await db.getAllAsync<{ event_kind: string }>(
      `SELECT event_kind FROM gamification_events WHERE event_kind IN ('plan', 'review', 'quest', 'freeze_grant')`,
    );

    expect(quests?.n).toBe(0);
    expect(badges?.n).toBe(0);
    expect(freezes?.n).toBe(0);
    expect(retiredEvents).toEqual([]);
  });

  it('Task 4.1 (RA-PLAN-03): reordering unrelated todos preserves PRISTINE_SPAWN_SQL undo retraction of a spawned daily copy', async () => {
    const db = await freshDatabase();
    const { addTodo, listTodos, toggleTodo, updateTodoOrder } =
      await import('@/features/todos/todos.data');
    const { toDateKey } = await import('@/lib/time');
    const t1 = await addTodo({ title: 'First task' });
    const t2 = await addTodo({ title: 'Second task' });
    const dailyId = await addTodo({
      title: 'Daily stretch',
      recurrence: 'daily',
      dueDate: toDateKey(),
    });

    const dailyBefore = (await listTodos()).find((row) => row.id === dailyId);
    expect(dailyBefore).toBeDefined();
    await toggleTodo(dailyBefore!);

    const spawned = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM todos WHERE recurrence_spawned_by_id = ? AND deleted_at IS NULL`,
      [dailyId],
    );
    expect(spawned).not.toBeNull();

    // Swap t1 and t2 in the pending list (matching TodosScreen drag-reorder of pending tasks).
    await updateTodoOrder([t2, t1, spawned!.id]);

    const dailyAfter = (await listTodos()).find((row) => row.id === dailyId);
    expect(dailyAfter).toBeDefined();
    await toggleTodo(dailyAfter!);

    const afterUndo = await db.getFirstAsync<{ deleted_at: string | null }>(
      `SELECT deleted_at FROM todos WHERE id = ?`,
      [spawned!.id],
    );
    expect(afterUndo?.deleted_at).not.toBeNull();
  });

  it('Task 4.3 & 4.4 (RA-HAB-01 / RA-HAB-02): binary habit caps at 1, emits refresh signal, and decouples linked-action failure from saved check-in', async () => {
    await freshDatabase();
    const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
    const { addTodo } = await import('@/features/todos/todos.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { setHabitDataRefreshHandler } = await import('@/core/notifications/habitDataSignals');
    const { linkedActionsEngine } = await import('@/core/linked-actions/linkedActions.engine');
    const { toDateKey } = await import('@/lib/time');

    const today = toDateKey();
    const habitId = await addHabit('Read 10 pages', 1, 'anytime');
    const linkedTodoId = await addTodo({ title: 'Log reading notes' });
    await replaceLinkedActionRulesForSourceEntity({
      feature: 'habits',
      entityType: 'habit',
      entityId: habitId,
      rules: [
        {
          status: 'active',
          directionPolicy: 'one_way',
          triggerType: 'habit.completed_for_day',
          target: {
            feature: 'todos',
            entityType: 'todo',
            entityId: linkedTodoId,
            effect: {
              kind: 'binary',
              type: 'todo.complete',
            },
          },
        },
      ],
    });

    let refreshCount = 0;
    setHabitDataRefreshHandler(() => {
      refreshCount += 1;
    });

    const spy = vi
      .spyOn(linkedActionsEngine, 'processSourceAction')
      .mockRejectedValueOnce(new Error('simulated linked action error'));

    try {
      const first = await incrementHabit(habitId, today);
      expect(first.count).toBe(1);
      expect(first.linkedActionsError).toBeTruthy();
      expect(refreshCount).toBe(1);

      // Second increment on binary habit must stay capped at 1 and not double-increment.
      const second = await incrementHabit(habitId, today);
      expect(second.count).toBe(1);
      expect(refreshCount).toBe(1);
    } finally {
      spy.mockRestore();
      setHabitDataRefreshHandler(null);
    }
  });
});
