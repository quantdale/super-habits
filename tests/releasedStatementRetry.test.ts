import { describe, expect, it, vi } from 'vitest';
import { retryReleasedPrepare } from '@/core/db/releasedStatementRetry';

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
});
