import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyOutboxFailure,
  nextAttemptEntry,
  OUTBOX_BLOCK_ATTEMPT_BOUND,
  OUTBOX_BLOCKED_REPROBE_BUDGET,
  repairLegacyBlockedEntries,
  type OutboxAttemptEntry,
  type OutboxAttemptLedger,
} from '@/core/sync/outboxAttempts';
import {
  chunk,
  compareVerifiedIds,
  evaluateVerificationPage,
  verifyPageRows,
  writeBatchRows,
} from '@/core/sync/syncBatching';
import {
  SyncEngine,
  SyncPushPartialFailureError,
  type SyncAdapter,
  type SyncPersistence,
  type SyncRecord,
  type SyncStatus,
} from '@/core/sync/sync.engine';

function createMemoryPersistence(
  initial: {
    outbox?: SyncRecord[];
    status?: SyncStatus | null;
    ledger?: OutboxAttemptLedger;
    failLoad?: boolean;
    maxRevision?: number;
  } = {},
): SyncPersistence & {
  outboxMap: Map<string, SyncRecord>;
  ledgerState: OutboxAttemptLedger;
  savedStatus: SyncStatus | null;
} {
  const outboxMap = new Map<string, SyncRecord>();
  for (const r of initial.outbox ?? []) {
    outboxMap.set(`${r.entity}:${r.id}`, { ...r });
  }
  const store = {
    outboxMap,
    ledgerState: { ...(initial.ledger ?? {}) },
    savedStatus: initial.status ?? null,
    loadOutbox(): Promise<SyncRecord[]> {
      if (initial.failLoad) return Promise.reject(new Error('disk read error'));
      return Promise.resolve([...outboxMap.values()]);
    },
    loadOutboxMaxRevision(): Promise<number> {
      return Promise.resolve(initial.maxRevision ?? 0);
    },
    saveOutbox(records: SyncRecord[]): Promise<void> {
      outboxMap.clear();
      for (const r of records) outboxMap.set(`${r.entity}:${r.id}`, { ...r });
      return Promise.resolve();
    },
    upsertOutbox(record: SyncRecord, revision: number): Promise<void> {
      const key = `${record.entity}:${record.id}`;
      const existing = outboxMap.get(key);
      if (existing && (existing.revision ?? 0) > revision) return Promise.resolve();
      outboxMap.set(key, { ...record, revision });
      return Promise.resolve();
    },
    removeOutbox(records: SyncRecord[]): Promise<void> {
      for (const r of records) {
        const key = `${r.entity}:${r.id}`;
        const existing = outboxMap.get(key);
        if (existing && existing.revision === r.revision) {
          outboxMap.delete(key);
        }
      }
      return Promise.resolve();
    },
    loadStatus(): Promise<SyncStatus | null> {
      return Promise.resolve(store.savedStatus);
    },
    saveStatus(status: SyncStatus): Promise<void> {
      store.savedStatus = status;
      return Promise.resolve();
    },
    loadAttemptLedger(): Promise<OutboxAttemptLedger> {
      return Promise.resolve({ ...store.ledgerState });
    },
    saveAttemptLedger(ledger: OutboxAttemptLedger): Promise<void> {
      store.ledgerState = { ...ledger };
      return Promise.resolve();
    },
  };
  return store;
}

describe('core/sync/outboxAttempts failure classification and streak state machine', () => {
  it('classifies exact persistent failure classes and keeps network/5xx/empty transient', () => {
    assert.equal(
      classifyOutboxFailure(new Error('Missing local rows for todos: todo_1')),
      'missing_local_row',
    );
    assert.equal(
      classifyOutboxFailure(new Error('PGRST204: column foo does not exist')),
      'missing_remote_column',
    );
    assert.equal(
      classifyOutboxFailure(new Error('PGRST205: table public.x does not exist')),
      'missing_remote_table',
    );
    assert.equal(
      classifyOutboxFailure(new Error('new row violates row-level security policy')),
      'permanently_rejected',
    );
    assert.equal(classifyOutboxFailure(new Error('503 Service Unavailable')), 'transient');
    assert.equal(classifyOutboxFailure(new Error('')), 'transient');
    assert.equal(classifyOutboxFailure({}), 'transient');
  });

  it('requires consecutive same-class persistent failures to block and resets streak on transient noise', () => {
    let entry: OutboxAttemptEntry | undefined;
    for (let i = 0; i < OUTBOX_BLOCK_ATTEMPT_BOUND - 1; i += 1) {
      const next = nextAttemptEntry(entry, 'missing_remote_table', '2026-04-10T00:00:00Z');
      assert.equal(next.blockedNow, false);
      entry = next.entry;
    }
    // Transient outage breaks the persistent streak.
    const transient = nextAttemptEntry(entry, 'transient', '2026-04-10T00:01:00Z');
    assert.equal(transient.blockedNow, false);
    assert.equal(transient.entry.persistentStreak, 0);

    // Switching persistent class starts at 1, not continuing prior streak.
    const switched = nextAttemptEntry(entry, 'missing_remote_column', '2026-04-10T00:02:00Z');
    assert.equal(switched.entry.persistentStreak, 1);

    // Reaching bound on same class blocks terminally.
    const terminal = nextAttemptEntry(entry, 'missing_remote_table', '2026-04-10T00:03:00Z');
    assert.equal(terminal.blockedNow, true);
    assert.equal(terminal.entry.blocked?.class, 'missing_remote_table');
  });

  it('repairs legacy blocked entries with bounded re-probe budget and excludes missing_local_row', () => {
    const ledger: OutboxAttemptLedger = {
      'todos:t1': {
        attempts: 5,
        firstFailureAt: '2026-04-01T00:00:00Z',
        lastFailureAt: '2026-04-01T00:05:00Z',
        lastClass: 'missing_remote_table',
        persistentStreak: 5,
        blocked: {
          class: 'missing_remote_table',
          reason: 'legacy block',
          at: '2026-04-01T00:05:00Z',
        },
      },
      'habits:h1': {
        attempts: 5,
        firstFailureAt: '2026-04-01T00:00:00Z',
        lastFailureAt: '2026-04-01T00:05:00Z',
        lastClass: 'missing_local_row',
        persistentStreak: 5,
        blocked: {
          class: 'missing_local_row',
          reason: 'gone locally',
          at: '2026-04-01T00:05:00Z',
        },
      },
    };

    const repaired = repairLegacyBlockedEntries(ledger, '2026-04-10T00:00:00Z');
    assert.deepEqual(repaired.reprobedKeys, ['todos:t1']);
    assert.equal(repaired.ledger['todos:t1'].blocked, null);
    assert.equal(repaired.ledger['todos:t1'].reprobedFrom?.budget, OUTBOX_BLOCKED_REPROBE_BUDGET);
    assert.notEqual(repaired.ledger['habits:h1'].blocked, null);

    // Second pass is idempotent.
    const second = repairLegacyBlockedEntries(repaired.ledger, '2026-04-10T01:00:00Z');
    assert.deepEqual(second.reprobedKeys, []);
  });
});

describe('core/sync/syncBatching server-cap & truncation detection', () => {
  it('chunks ordered batches and enforces declared server row caps', () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.throws(() => chunk([1], 0), /positive/);
    assert.equal(writeBatchRows(100), 99);
    assert.equal(verifyPageRows(100), 100);
    assert.throws(() => writeBatchRows(5), /minimum/);
  });

  it('distinguishes PostgREST max_rows truncation from genuinely missing rows', () => {
    const truncatedPage = evaluateVerificationPage({
      expectedRows: 50,
      receivedIds: Array.from({ length: 51 }, (_, i) => `id_${i}`),
      pageSize: 100,
    });
    assert.equal(truncatedPage.ok, false);
    if (!truncatedPage.ok) assert.equal(truncatedPage.reason, 'truncated');

    const expected1001 = Array.from({ length: 1001 }, (_, i) => `id_${i}`);
    const confirmed1000 = expected1001.slice(0, 1000);
    const capped = compareVerifiedIds(expected1001, confirmed1000, { serverCap: 1000 });
    assert.equal(capped.ok, false);
    if (!capped.ok) assert.equal(capped.reason, 'truncated');

    const genuineMissing = compareVerifiedIds(['a', 'b', 'c'], ['a', 'c'], { serverCap: 1000 });
    assert.equal(genuineMissing.ok, false);
    if (!genuineMissing.ok) {
      assert.equal(genuineMissing.reason, 'incomplete');
      if (genuineMissing.reason === 'incomplete') assert.deepEqual(genuineMissing.missing, ['b']);
    }
  });
});

describe('core/sync/sync.engine queue coalescing, partial failure, and revision floor recovery', () => {
  it('coalesces per (entity,id), isolates enqueue-during-flush, and shares concurrent flush calls', async () => {
    const pushedBatches: SyncRecord[][] = [];
    let releasePush: (() => void) | null = null;
    let notifyPushEntered: (() => void) | null = null;
    const pushEntered = new Promise<void>((resolve) => {
      notifyPushEntered = resolve;
    });
    const adapter: SyncAdapter = {
      async push(records) {
        pushedBatches.push([...records]);
        if (pushedBatches.length === 1) {
          notifyPushEntered?.();
          await new Promise<void>((resolve) => {
            releasePush = resolve;
          });
        }
      },
      pull() {
        return Promise.resolve([]);
      },
    };
    const persistence = createMemoryPersistence();
    const engine = new SyncEngine(adapter, persistence);

    engine.enqueue({
      entity: 'todos',
      id: 't1',
      updatedAt: '2026-04-10T00:00:00Z',
      operation: 'create',
    });
    engine.enqueue({
      entity: 'todos',
      id: 't1',
      updatedAt: '2026-04-10T00:01:00Z',
      operation: 'update',
    });
    assert.equal(engine.getPendingCount(), 1);

    const flush1 = engine.flush();
    const flush2 = engine.flush(); // shares in-flight promise
    // Enqueue a new record while flush1 is in flight.
    engine.enqueue({
      entity: 'todos',
      id: 't2',
      updatedAt: '2026-04-10T00:02:00Z',
      operation: 'create',
    });
    assert.equal(engine.getPendingCount(), 1);

    await pushEntered;
    const release = releasePush as (() => void) | null;
    if (release) release();
    await Promise.all([flush1, flush2]);

    assert.equal(pushedBatches.length, 1);
    assert.equal(pushedBatches[0].length, 1);
    assert.equal(pushedBatches[0][0].operation, 'update');
    assert.equal(engine.getPendingCount(), 1);

    await engine.flush();
    assert.equal(pushedBatches.length, 2);
    assert.equal(pushedBatches[1][0].id, 't2');
    assert.equal(engine.getPendingCount(), 0);
  });

  it('classifies partial failures per record and moves persistently failing records out of retry queue', async () => {
    const persistence = createMemoryPersistence();
    const t1: SyncRecord = {
      entity: 'todos',
      id: 't1',
      updatedAt: '2026-04-10T00:00:00Z',
      operation: 'create',
    };
    const t2: SyncRecord = {
      entity: 'habits',
      id: 'h1',
      updatedAt: '2026-04-10T00:00:00Z',
      operation: 'create',
    };
    const t3: SyncRecord = {
      entity: 'calorie_entries',
      id: 'c1',
      updatedAt: '2026-04-10T00:00:00Z',
      operation: 'create',
    };

    const adapter: SyncAdapter = {
      push(records) {
        const failed = records.filter((r) => r.id !== 't1');
        if (failed.length === 0) return Promise.resolve();
        const failures = failed.map((record) => ({
          record,
          error:
            record.id === 'h1'
              ? new Error('PGRST205: table habits does not exist')
              : new Error('503 temporary outage'),
        }));
        return Promise.reject(new SyncPushPartialFailureError('partial failure', failed, failures));
      },
      pull() {
        return Promise.resolve([]);
      },
    };

    const engine = new SyncEngine(adapter, persistence);
    engine.enqueue(t1);
    engine.enqueue(t2);
    engine.enqueue(t3);

    // Silence expected terminal-block warning during test.
    const originalWarn = console.warn;
    console.warn = () => {};
    try {
      for (let attempt = 0; attempt < OUTBOX_BLOCK_ATTEMPT_BOUND; attempt += 1) {
        await assert.rejects(() => engine.flush(), SyncPushPartialFailureError);
      }
    } finally {
      console.warn = originalWarn;
    }

    // t1 succeeded on attempt 1 and was removed; h1 hit terminal block and left retry queue;
    // c1 had only transient failures and remains retryable!
    assert.equal(engine.isBlocked(t2), true);
    assert.equal(engine.isBlocked(t3), false);
    assert.equal(engine.getPendingCount(), 1);
    assert.deepEqual(engine.getBlockedKeys(), ['habits:h1']);
  });

  it('recovers monotonic revision floor when hydrate fails so new writes beat persisted revisions', async () => {
    const persistence = createMemoryPersistence({ failLoad: true, maxRevision: 500 });
    const engine = new SyncEngine(undefined, persistence);
    await assert.rejects(() => engine.hydrate(), /disk read error/);
    const prepared = engine.prepare({
      entity: 'todos',
      id: 't_new',
      updatedAt: '2026-04-10T00:00:00Z',
      operation: 'create',
    });
    assert.ok(prepared.revision > 500);
  });
});
