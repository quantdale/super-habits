import { describe, expect, it } from 'vitest';
import type * as SQLite from 'expo-sqlite';
import { trackDatabaseActivity } from '@/core/db/databaseActivity';
import {
  pendingLocalWorkCount,
  trackPendingLocalWork,
  waitForPendingLocalWork,
} from '@/lib/pendingLocalWork';
import { withSQLiteWriter } from '@/core/db/sqliteWriter';

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('waitForPendingLocalWork', () => {
  it('resolves true when nothing is in flight', async () => {
    expect(pendingLocalWorkCount()).toBe(0);
    await expect(waitForPendingLocalWork(1_000)).resolves.toBe(true);
  });

  it('waits for a tracked operation to finish before resolving true', async () => {
    const commit = deferred();
    void trackPendingLocalWork(commit.promise);
    let settled: boolean | null = null;
    const waiting = waitForPendingLocalWork(2_000).then((value) => {
      settled = value;
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(settled).toBeNull();
    commit.resolve();
    await waiting;
    expect(settled).toBe(true);
  });

  it('resolves false (never rejects) when work outlasts the timeout', async () => {
    const commit = deferred();
    void trackPendingLocalWork(commit.promise);
    await expect(waitForPendingLocalWork(150)).resolves.toBe(false);
    commit.resolve();
    await expect(waitForPendingLocalWork(1_000)).resolves.toBe(true);
  });

  it('treats a rejected write as settled and keeps the rejection for the caller', async () => {
    const failing = Promise.reject(new Error('disk full'));
    const tracked = trackPendingLocalWork(failing);
    await expect(tracked).rejects.toThrow('disk full');
    await expect(waitForPendingLocalWork(1_000)).resolves.toBe(true);
  });

  it('counts a writer still queued behind another in the FIFO as pending', async () => {
    const db = {} as SQLite.SQLiteDatabase;
    const first = deferred();
    const firstWriter = withSQLiteWriter(db, () => first.promise);
    let secondRan = false;
    const secondWriter = withSQLiteWriter(db, async () => {
      secondRan = true;
    });
    // Two writers enqueued (first in flight, second waiting).
    expect(pendingLocalWorkCount()).toBeGreaterThanOrEqual(2);
    let settled: boolean | null = null;
    const waiting = waitForPendingLocalWork(2_000).then((value) => {
      settled = value;
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(settled).toBeNull();
    first.resolve();
    await Promise.all([firstWriter, secondWriter, waiting]);
    expect(secondRan).toBe(true);
    expect(settled).toBe(true);
  });
});

describe('trackDatabaseActivity', () => {
  it('tracks async calls on the real handle and passes sync values through', async () => {
    const commit = deferred<string>();
    const handle = {
      label: 'db',
      calls: [] as string[],
      runAsync(this: { calls: string[] }, sql: string) {
        this.calls.push(sql);
        return commit.promise;
      },
      isInTransactionSync() {
        return false;
      },
    };
    const tracked = trackDatabaseActivity(handle);
    expect(tracked.label).toBe('db');
    expect(tracked.isInTransactionSync()).toBe(false);
    expect(tracked.runAsync).toBe(tracked.runAsync);

    const result = tracked.runAsync('INSERT 1');
    expect(handle.calls).toEqual(['INSERT 1']);
    expect(pendingLocalWorkCount()).toBe(1);
    await expect(waitForPendingLocalWork(100)).resolves.toBe(false);
    commit.resolve('ok');
    await expect(result).resolves.toBe('ok');
    await expect(waitForPendingLocalWork(1_000)).resolves.toBe(true);
  });
});
