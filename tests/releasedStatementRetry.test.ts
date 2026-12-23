import { beforeEach, describe, expect, it, vi } from 'vitest';
import { retryReleasedCalls } from '@/core/db/releasedStatementRetry';
import { withSQLiteTransaction } from '@/core/db/transactions';

const platform = vi.hoisted(() => ({ OS: 'android' }));
vi.mock('react-native', () => ({ Platform: platform }));

const released = (code = 'ERR_USING_RELEASED_SHARED_OBJECT') =>
  Object.assign(new Error('Cannot use shared object that was already released'), { code });

function database(prepare: (source: string) => Promise<unknown>) {
  return {
    prepareAsync: prepare,
    // expo-sqlite's runAsync prepares through `this`, exactly once per call.
    async runAsync(this: { prepareAsync: typeof prepare }, source: string) {
      return this.prepareAsync(source);
    },
  } as unknown as Parameters<typeof retryReleasedCalls>[0] & {
    runAsync(source: string): Promise<unknown>;
  };
}

describe('retryReleasedCalls', () => {
  beforeEach(() => {
    platform.OS = 'android';
  });

  it('prepares again when Android wrongly reports a new statement as released', async () => {
    const prepare = vi
      .fn()
      .mockRejectedValueOnce(released())
      .mockRejectedValueOnce(released('ERR_INVALID_SHARED_OBJECT_ID'))
      .mockResolvedValue('statement');

    await expect(retryReleasedCalls(database(prepare)).runAsync('SELECT 1')).resolves.toBe(
      'statement',
    );
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(prepare).toHaveBeenLastCalledWith('SELECT 1');
  });

  it('gives up after three attempts and reports the original error', async () => {
    const prepare = vi.fn().mockImplementation(() => Promise.reject(released()));

    await expect(retryReleasedCalls(database(prepare)).runAsync('SELECT 1')).rejects.toThrow(
      'already released',
    );
    expect(prepare).toHaveBeenCalledTimes(3);
  });

  it('never repeats any other failure', async () => {
    const prepare = vi.fn().mockRejectedValue(new Error('no such table'));

    await expect(retryReleasedCalls(database(prepare)).runAsync('SELECT 1')).rejects.toThrow(
      'no such table',
    );
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it('covers the separate handle a native transaction runs on', async () => {
    const prepare = vi.fn().mockRejectedValueOnce(released()).mockResolvedValue('statement');
    const root = {
      withTransactionAsync: vi.fn(),
      withExclusiveTransactionAsync: (task: (db: unknown) => Promise<void>) =>
        task(database(prepare)),
    } as unknown as Parameters<typeof withSQLiteTransaction>[0];

    await expect(withSQLiteTransaction(root, (db) => db.runAsync('SELECT 1'))).resolves.toBe(
      'statement',
    );
    expect(prepare).toHaveBeenCalledTimes(2);
  });

  it('repeats a statement call that was refused before it ran, and only that one', async () => {
    const native = {
      runAsync: vi.fn().mockRejectedValueOnce(released()).mockResolvedValue({ changes: 1 }),
      stepAsync: vi
        .fn()
        .mockRejectedValueOnce(released('ERR_INVALID_SHARED_OBJECT_ID'))
        .mockResolvedValue(null),
      getAllAsync: vi.fn().mockRejectedValue(new Error('constraint failed')),
      finalizeAsync: vi.fn().mockResolvedValue(undefined),
    };
    const calls = { ...native };
    const db = retryReleasedCalls(database(() => Promise.resolve({ nativeStatement: native })));
    await db.prepareAsync('INSERT');

    await expect(native.runAsync('db', { $id: 'a' })).resolves.toEqual({ changes: 1 });
    expect(calls.runAsync).toHaveBeenCalledTimes(2);
    expect(calls.runAsync).toHaveBeenLastCalledWith('db', { $id: 'a' });
    await expect(native.stepAsync('db')).resolves.toBeNull();
    await expect(native.getAllAsync('db')).rejects.toThrow('constraint failed');
    expect(calls.getAllAsync).toHaveBeenCalledTimes(1);
    await native.finalizeAsync('db');
    expect(calls.finalizeAsync).toHaveBeenCalledTimes(1);
  });

  it('repeats a COMMIT that was refused before it ran', async () => {
    const exec = vi.fn().mockRejectedValueOnce(released()).mockResolvedValue(undefined);
    const nativeDatabase = { execAsync: exec };
    retryReleasedCalls(Object.assign(database(vi.fn()), { nativeDatabase }) as never);

    await expect(nativeDatabase.execAsync('COMMIT')).resolves.toBeUndefined();
    expect(exec).toHaveBeenCalledTimes(2);
  });

  it('leaves other platforms alone', () => {
    platform.OS = 'web';
    const prepare = vi.fn();
    expect(retryReleasedCalls(database(prepare)).prepareAsync).toBe(prepare);
  });
});
