import { describe, expect, it, vi } from 'vitest';
import { NoopSyncAdapter, NoopSyncPersistence, SyncEngine } from '@/core/sync/sync.engine';

function record(id: string, revision: number) {
  return {
    entity: 'todos',
    id,
    updatedAt: '2026-12-07T00:00:00.000Z',
    operation: 'update' as const,
    revision,
  };
}

class FixturePersistence extends NoopSyncPersistence {
  override async loadOutbox() {
    return [
      record('a', 3),
      record('b', 4),
      { ...record('a', 5), operation: 'delete' as const },
      record('a', 2),
    ];
  }
}

describe('indexed outbox replay', () => {
  it('preserves position and newest revision across hydrate, failed flush and re-enqueue', async () => {
    const adapter = new NoopSyncAdapter();
    const push = vi.spyOn(adapter, 'push').mockRejectedValueOnce(new Error('Offline'));
    const engine = new SyncEngine(adapter, new FixturePersistence());
    await engine.hydrate();
    expect(engine.getPendingCount()).toBe(2);
    await expect(engine.flush()).rejects.toThrow('Offline');
    expect(push).toHaveBeenNthCalledWith(1, [
      expect.objectContaining({ id: 'a', operation: 'delete' }),
      expect.objectContaining({ id: 'b' }),
    ]);
    engine.enqueue(record('b', 0));
    engine.forgetDurablyDeleted([record('a', 5)]);
    engine.enqueue({ ...record('b', 0), operation: 'delete' });
    engine.enqueue(record('c', 0));
    expect(engine.getPendingCount()).toBe(2);
    await engine.flush();
    expect(push).toHaveBeenNthCalledWith(2, [
      expect.objectContaining({ id: 'b', operation: 'delete' }),
      expect.objectContaining({ id: 'c' }),
    ]);
    expect(engine.getPendingCount()).toBe(0);
  });
});
