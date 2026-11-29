/**
 * Pending local work: writes (and the reads around them) that must reach
 * on-device storage before the page may be reloaded, e.g. when applying a
 * PWA update.
 *
 * Producers register promises: the database handle wrapper
 * (core/db/databaseActivity.ts), the `withSQLiteWriter` FIFO from enqueue
 * time, `runBackupMutation` from its call (including its pre-transaction
 * session read), and feature data-layer saves from their call.
 * `waitForPendingLocalWork` is the consumer-side facade; UI code uses it
 * without depending on database infrastructure.
 */

const pendingWork = new Set<Promise<unknown>>();

/** Gap with no tracked work required before local work counts as settled. */
const QUIET_WINDOW_MS = 50;

/** Register in-flight local work; returns the same promise unchanged. */
export function trackPendingLocalWork<T>(work: Promise<T>): Promise<T> {
  pendingWork.add(work);
  const settle = () => {
    pendingWork.delete(work);
  };
  // The derived promise is handled on both paths; the caller still observes
  // the original rejection through the returned promise.
  work.then(settle, settle);
  return work;
}

/** Number of tracked units of local work still in flight. */
export function pendingLocalWorkCount(): number {
  return pendingWork.size;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve `true` once no tracked local work is in flight (and none starts
 * within a short quiet window, which covers the microtask gap between a
 * writer finishing and the next queued one starting). Resolve `false` if the
 * work has not settled within `timeoutMs`; callers must then keep the page.
 * Never rejects: a failed write is settled, not pending.
 */
export function waitForPendingLocalWork(timeoutMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let finished = false;
    const finish = (settled: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(settled);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    void (async () => {
      while (!finished) {
        if (pendingWork.size > 0) {
          await Promise.allSettled([...pendingWork]);
          continue;
        }
        await delay(QUIET_WINDOW_MS);
        if (pendingWork.size === 0) finish(true);
      }
    })();
  });
}
