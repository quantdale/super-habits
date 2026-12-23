import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toggleStudioFocus, type StudioFocusSession } from '@/features/pomodoro/pomodoro.domain';
import { freshDatabase, type TestDatabase } from './helpers/db';

vi.mock('expo-constants', () => ({ default: { expoConfig: { version: '0.0.0' } } }));

/**
 * The V2 Focus session against real SQLite: a Finish consumes the exact stored
 * session and writes its row, outbox intent and deletion in one transaction, so
 * no retry, stale press or restart can log it twice or lose it.
 */
const MIN = 60_000;
const KEY = 'pomodoro.studio_focus.v1';
const CHOICE = 'pomodoro.studio_focus_todo.v1';

describe('studio focus persistence', () => {
  let db: TestDatabase;
  let data: typeof import('@/features/pomodoro/pomodoro.data');
  let start: number;
  let session: StudioFocusSession;

  const stored = async (key = KEY) =>
    (await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [key]))
      ?.value ?? null;
  const rows = () =>
    db.getAllAsync(
      'SELECT id, duration_seconds, linked_todo_id, linked_todo_title FROM pomodoro_sessions',
    );
  const intents = () =>
    db.getAllAsync("SELECT id, operation FROM sync_outbox WHERE entity = 'pomodoro_sessions'");
  const addTodo = async (title: string) => {
    const todos = await import('@/features/todos/todos.data');
    await todos.addTodo({ title });
    const todo = (await todos.listTodos()).find((row) => row.title === title);
    return { id: todo!.id, title };
  };

  beforeEach(async () => {
    db = await freshDatabase();
    data = await import('@/features/pomodoro/pomodoro.data');
    start = Date.now() - 30 * MIN;
    session = {
      id: `pom_${start}_abcd1234`,
      target: { id: 'todo_a', title: 'Task A' },
      durationMin: 25,
      startedAtMs: start,
      accumulatedMs: 0,
      resumedAtMs: start,
    };
  });

  it('recovers a running session past zero without logging it', async () => {
    await data.changeStudioFocus(null, session);
    for (let i = 0; i < 2; i++) {
      expect(await data.recoverStudioFocus()).toEqual({ session, target: null });
    }
    expect(await rows()).toEqual([]);
    expect(await intents()).toEqual([]);
  });

  it('logs just the planned length through the same single finish', async () => {
    const paused = toggleStudioFocus(session, start + 30 * MIN);
    await data.changeStudioFocus(null, paused);
    await db.execAsync(`CREATE TRIGGER block BEFORE INSERT ON pomodoro_sessions
      BEGIN SELECT RAISE(ABORT, 'blocked'); END;`);
    const planned = { kind: 'finish', session: paused, plannedOnly: true } as const;
    await expect(data.recordStudioFocus(planned)).rejects.toThrow('blocked');
    // The overtime survives a failed press, so either length can still be chosen.
    expect((await data.recoverStudioFocus()).session).toEqual(paused);
    await db.execAsync('DROP TRIGGER block');

    // Two tabs choose differently at once, then one retries: the first one counts.
    const full = { kind: 'finish', session: paused } as const;
    const results = await Promise.all([
      data.recordStudioFocus(planned),
      data.recordStudioFocus(full),
    ]);
    results.push(await data.recordStudioFocus(full));
    expect(results.map((result) => result.inserted)).toEqual([true, false, false]);
    expect(results.map((result) => result.durationSeconds)).toEqual([1500, 1500, 1500]);
    expect(
      await db.getAllAsync(
        'SELECT id, started_at, ended_at, duration_seconds FROM pomodoro_sessions',
      ),
    ).toEqual([
      {
        id: session.id,
        started_at: new Date(start).toISOString(),
        ended_at: new Date(start + 25 * MIN).toISOString(),
        duration_seconds: 1500,
      },
    ]);
    expect(await intents()).toEqual([{ id: session.id, operation: 'create' }]);
    expect(await stored()).toBeNull();
  });

  it('keeps, settles and logs a session after the clock is set back two days', async () => {
    const ahead = start + 2 * 24 * 60 * MIN;
    const wrong = { ...session, startedAtMs: ahead, resumedAtMs: null, accumulatedMs: 10 * MIN };
    await data.changeStudioFocus(null, wrong);
    const { session: settled } = await data.recoverStudioFocus();
    expect(settled).toMatchObject({ id: session.id, accumulatedMs: 10 * MIN, resumedAtMs: null });
    // Settled once and stored, so Finish still matches the stored session.
    expect(await stored()).toBe(JSON.stringify(settled));
    expect((await data.recoverStudioFocus()).session).toEqual(settled);
    await data.recordStudioFocus({ kind: 'finish', session: settled! });
    const row = await db.getFirstAsync<{ ended_at: string; duration_seconds: number }>(
      'SELECT ended_at, duration_seconds FROM pomodoro_sessions',
    );
    expect(row?.duration_seconds).toBe(600);
    expect(Date.parse(row!.ended_at)).toBeLessThanOrEqual(Date.now());
    expect(await intents()).toHaveLength(1);
  });

  it('leaves the session alone when the legacy timer is reconciled at boot', async () => {
    await data.changeStudioFocus(null, session);
    expect(await data.reconcilePomodoroActiveTimerAtBoot()).toEqual({ status: 'none' });
    expect((await data.recoverStudioFocus()).session).toEqual(session);
    expect(await rows()).toEqual([]);
  });

  it('credits the whole session to the last choice and logs it exactly once', async () => {
    await data.changeStudioFocus(null, session);
    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(session, paused);
    const toB = { ...paused, target: { id: 'todo_b', title: 'Task B' } };
    await data.changeStudioFocus(paused, toB);

    const input = { kind: 'finish', session: toB } as const;
    const results = await Promise.all([
      data.recordStudioFocus(input),
      data.recordStudioFocus(input),
    ]);
    expect(results.map((result) => result.inserted).sort()).toEqual([false, true]);
    expect(await rows()).toEqual([
      {
        id: session.id,
        duration_seconds: 600,
        linked_todo_id: 'todo_b',
        linked_todo_title: 'Task B',
      },
    ]);
    expect(await intents()).toEqual([{ id: session.id, operation: 'create' }]);
    expect(await stored()).toBeNull();
  });

  it('logs no task once the session is unlinked', async () => {
    const paused = { ...toggleStudioFocus(session, start + 5 * MIN), target: null };
    await data.changeStudioFocus(null, paused);
    await data.recordStudioFocus({ kind: 'finish', session: paused });
    expect(await rows()).toEqual([
      { id: session.id, duration_seconds: 300, linked_todo_id: null, linked_todo_title: null },
    ]);
  });

  it('keeps the frozen session through a failed insert, then logs it once on retry', async () => {
    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(null, paused);
    await db.execAsync(`CREATE TRIGGER block BEFORE INSERT ON pomodoro_sessions
      BEGIN SELECT RAISE(ABORT, 'blocked'); END;`);
    const input = { kind: 'finish', session: paused } as const;
    await expect(data.recordStudioFocus(input)).rejects.toThrow('blocked');
    expect(await rows()).toEqual([]);
    expect(await intents()).toEqual([]);
    expect((await data.recoverStudioFocus()).session).toEqual(paused);

    await db.execAsync('DROP TRIGGER block');
    await data.recordStudioFocus(input);
    expect(await rows()).toHaveLength(1);
    expect(await intents()).toHaveLength(1);
    expect((await data.recoverStudioFocus()).session).toBeNull();
  });

  it('refuses a finish, change or launch built on an outdated session', async () => {
    await data.changeStudioFocus(null, session);
    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(session, paused);

    const stale = toggleStudioFocus(session, start + 20 * MIN);
    await expect(data.recordStudioFocus({ kind: 'finish', session: stale })).rejects.toThrow(
      /changed/,
    );
    await expect(data.changeStudioFocus(session, stale)).rejects.toThrow(/changed/);
    const rival = { ...session, id: `pom_${start}_zzzz9999` };
    await expect(data.changeStudioFocus(null, rival)).rejects.toThrow(/changed/);
    await expect(data.changeStudioFocus(paused, rival)).rejects.toThrow(/Invalid/);
    await expect(
      data.recordStudioFocus({
        kind: 'manual',
        id: rival.id,
        durationMin: 25,
        target: null,
        anchorMs: Date.now(),
      }),
    ).rejects.toThrow(/changed/);

    expect((await data.recoverStudioFocus()).session).toEqual(paused);
    expect(await rows()).toEqual([]);
  });

  it('cannot log or revive a discarded session', async () => {
    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(null, paused);
    await data.changeStudioFocus(paused, null);
    await expect(data.recordStudioFocus({ kind: 'finish', session: paused })).rejects.toThrow(
      /changed/,
    );
    await expect(data.changeStudioFocus(paused, session)).rejects.toThrow(/changed/);
    expect(await data.recoverStudioFocus()).toEqual({ session: null, target: null });
    expect(await rows()).toEqual([]);
  });

  it('drops malformed and already logged sessions without a phantom row', async () => {
    const put = (value: string) =>
      db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [KEY, value]);
    for (const value of ['{broken', '[]', JSON.stringify({ ...session, durationMin: 0 })]) {
      await put(value);
      expect((await data.recoverStudioFocus()).session).toBeNull();
      expect(await stored()).toBeNull();
    }
    expect(await rows()).toEqual([]);

    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(null, paused);
    await data.recordStudioFocus({ kind: 'finish', session: paused });
    await put(JSON.stringify(paused));
    expect((await data.recoverStudioFocus()).session).toBeNull();
    expect(await rows()).toHaveLength(1);
  });

  it('logs two deliberate manual blocks but only one per press', async () => {
    const manual = (suffix: string) =>
      data.recordStudioFocus({
        kind: 'manual',
        id: `pom_${start}_${suffix}`,
        durationMin: 25,
        target: null,
        anchorMs: Date.now(),
      });
    await manual('aaaaaaaa');
    await manual('aaaaaaaa');
    await manual('bbbbbbbb');
    expect(await rows()).toHaveLength(2);
    expect(await intents()).toHaveLength(2);
  });

  it('remembers an idle choice until it is used, cleared or no longer open', async () => {
    const todo = await addTodo('Write report');
    await data.chooseStudioFocusTodo(todo);
    expect(await data.recoverStudioFocus()).toEqual({ session: null, target: todo });

    await data.chooseStudioFocusTodo(null);
    expect((await data.recoverStudioFocus()).target).toBeNull();

    await data.chooseStudioFocusTodo(todo);
    await data.changeStudioFocus(null, session);
    expect(await stored(CHOICE)).toBeNull();
    await data.changeStudioFocus(session, null);

    await data.chooseStudioFocusTodo(todo);
    await data.recordStudioFocus({
      kind: 'manual',
      id: `pom_${start}_cccccccc`,
      durationMin: 25,
      target: todo,
      anchorMs: Date.now(),
    });
    expect(await stored(CHOICE)).toBeNull();

    await data.chooseStudioFocusTodo(todo);
    await db.runAsync('UPDATE todos SET completed = 1 WHERE id = ?', [todo.id]);
    expect((await data.recoverStudioFocus()).target).toBeNull();
    expect(await stored(CHOICE)).toBeNull();
  });

  it('rewards a finish once even when it is retried after it committed', async () => {
    const paused = toggleStudioFocus(session, start + 10 * MIN);
    await data.changeStudioFocus(null, paused);
    const { awardGamificationAction } = await import('@/features/gamification/gamification.data');
    for (let i = 0; i < 2; i++) {
      const { id } = await data.recordStudioFocus({ kind: 'finish', session: paused });
      await awardGamificationAction({ kind: 'focus', entityId: id });
    }
    expect(
      await db.getAllAsync("SELECT id FROM gamification_events WHERE event_kind = 'focus'"),
    ).toHaveLength(1);
  });

  it('stays out of settings backups and portable exports', async () => {
    await data.changeStudioFocus(null, session);
    await db.runAsync('INSERT INTO app_meta (key, value) VALUES (?, ?)', [CHOICE, 'todo_a']);
    const { exportPortableBackup } = await import('@/core/portable/portableExport');
    const { readRecoverableSettings } = await import('@/core/backup/backupSettings');
    const { appMetaKeys } = await import('@/core/db/appMeta');
    const text =
      JSON.stringify(await exportPortableBackup()) +
      JSON.stringify(await readRecoverableSettings(db as never));
    expect(text).toContain('pomodoro');
    expect(text).not.toMatch(/studio_?focus|Task A|todo_a/i);
    expect(appMetaKeys.studioFocus.backupPolicy).toBe('local_only');
    expect(appMetaKeys.studioFocusTodoId.backupPolicy).toBe('local_only');
  });
});
