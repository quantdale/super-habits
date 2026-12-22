import { beforeEach, describe, expect, it, vi } from 'vitest';
import { retryReleasedPrepare } from '@/core/db/releasedStatementRetry';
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
  } as unknown as Parameters<typeof retryReleasedPrepare>[0] & {
    runAsync(source: string): Promise<unknown>;
  };
}

describe('retryReleasedPrepare', () => {
  beforeEach(() => {
    platform.OS = 'android';
  });

  it('prepares again when Android wrongly reports a new statement as released', async () => {
    const prepare = vi
      .fn()
      .mockRejectedValueOnce(released())
      .mockRejectedValueOnce(released('ERR_INVALID_SHARED_OBJECT_ID'))
      .mockResolvedValue('statement');

    await expect(retryReleasedPrepare(database(prepare)).runAsync('SELECT 1')).resolves.toBe(
      'statement',
    );
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(prepare).toHaveBeenLastCalledWith('SELECT 1');
  });

  it('gives up after three attempts and reports the original error', async () => {
    const prepare = vi.fn().mockImplementation(() => Promise.reject(released()));

    await expect(retryReleasedPrepare(database(prepare)).runAsync('SELECT 1')).rejects.toThrow(
      'already released',
    );
    expect(prepare).toHaveBeenCalledTimes(3);
  });

  it('never repeats any other failure', async () => {
    const prepare = vi.fn().mockRejectedValue(new Error('no such table'));

    await expect(retryReleasedPrepare(database(prepare)).runAsync('SELECT 1')).rejects.toThrow(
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

  it('leaves other platforms alone', () => {
    platform.OS = 'web';
    const prepare = vi.fn();
    expect(retryReleasedPrepare(database(prepare)).prepareAsync).toBe(prepare);
  });
});
