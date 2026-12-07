import { describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

const updatedAt = '2026-12-07T00:00:00.000Z';

describe('outbox performance (RA-DATA-01/02)', () => {
  it('hydrates 40,000 durable rows within the regression tripwire', async () => {
    const db = await freshDatabase();
    try {
      await db.execAsync(`
        WITH RECURSIVE revisions(n) AS (
          VALUES (1) UNION ALL SELECT n + 1 FROM revisions WHERE n < 40000
        )
        INSERT INTO sync_outbox(entity, id, operation, updated_at, revision)
        SELECT 'todos', 'todo_' || n, 'update', '${updatedAt}', n FROM revisions;
      `);
      const { SyncEngine } = await import('@/core/sync/sync.engine');
      const { SqliteSyncPersistence } = await import('@/core/sync/syncPersistence');
      const engine = new SyncEngine(undefined, new SqliteSyncPersistence());
      const started = performance.now();
      await engine.hydrate();
      // A generous regression tripwire, not a phone cold-start budget.
      expect(performance.now() - started).toBeLessThan(5000);
      expect(engine.getPendingCount()).toBe(40_000);
      expect(
        engine.prepare({ entity: 'todos', id: 'todo_40000', updatedAt, operation: 'delete' })
          .revision,
      ).toBe(40_001);
    } finally {
      await db.closeAsync();
    }
  }, 45_000);

  it('retains an unowned durable intent without scanning for adoption on an unbound device', async () => {
    const db = await freshDatabase();
    try {
      const { addTodo } = await import('@/features/todos/todos.data');
      const read = vi.spyOn(db, 'getFirstAsync');
      const id = await addTodo({ title: 'Kept offline' });
      expect(read.mock.calls.some(([sql]) => /COUNT\(\*\)/i.test(sql))).toBe(false);
      expect(await db.getFirstAsync('SELECT id, owner_user_id FROM sync_outbox')).toEqual({
        id,
        owner_user_id: null,
      });
    } finally {
      await db.closeAsync();
    }
  });
});
