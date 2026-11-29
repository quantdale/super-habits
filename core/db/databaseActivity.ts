/**
 * In-flight database work, tracked so a page reload (applying a PWA update)
 * can wait for pending writes to reach SQLite before the document goes away.
 *
 * Two sources feed one registry:
 *  - every promise-returning call on the app's database handle (the handle
 *    `getDatabase()` returns is wrapped by `trackDatabaseActivity`), which
 *    covers raw `runAsync`/`execAsync` writes and the full BEGIN…COMMIT span
 *    of `withTransactionAsync`;
 *  - every participating writer queued on the `withSQLiteWriter` FIFO, from
 *    enqueue time, so a writer waiting behind another is never "idle".
 *
 * Reads are tracked too: waiting for a quick read is harmless, and the
 * registry stays free of SQL parsing.
 */

const pendingOperations = new Set<Promise<unknown>>();

/** Gap with no tracked work required before the database counts as settled. */
const QUIET_WINDOW_MS = 50;

/** Register an in-flight operation; returns the same promise unchanged. */
export function trackDatabaseOperation<T>(operation: Promise<T>): Promise<T> {
  pendingOperations.add(operation);
  const settle = () => {
    pendingOperations.delete(operation);
  };
  // The derived promise is handled on both paths; the caller still observes
  // the original rejection through the returned promise.
  operation.then(settle, settle);
  return operation;
}

/** Number of tracked operations still in flight. */
export function pendingDatabaseOperationCount(): number {
  return pendingOperations.size;
}

function isPromiseLike(value: unknown): value is Promise<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

const trackedTargets = new WeakMap<object, object>();

/**
 * Wrap a database handle so every async method call is tracked. Methods are
 * invoked on the real handle (`this` is the target), so adapter internals and
 * class fields behave exactly as before; non-function properties pass
 * through untouched. Wrappers are cached per method VALUE, so a method that
 * is later replaced on the handle (tests, adapters) is honored.
 */
export function trackDatabaseActivity<T extends object>(database: T): T {
  const wrappers = new WeakMap<object, (...args: unknown[]) => unknown>();
  const tracked = new Proxy(database, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== 'function') return value;
      const method = value as (...args: unknown[]) => unknown;
      const cached = wrappers.get(method);
      if (cached) return cached;
      const wrapper = (...args: unknown[]) => {
        const result = method.apply(target, args);
        return isPromiseLike(result) ? trackDatabaseOperation(Promise.resolve(result)) : result;
      };
      wrappers.set(method, wrapper);
      return wrapper;
    },
  });
  trackedTargets.set(tracked, database);
  return tracked;
}

/** The raw adapter handle behind a tracked handle (identity checks in tests). */
export function unwrapTrackedDatabase<T extends object>(database: T): T {
  return (trackedTargets.get(database) as T | undefined) ?? database;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve `true` once no tracked database work is in flight (and none starts
 * within a short quiet window, which covers the microtask gap between a
 * writer finishing and the next queued one starting). Resolve `false` if the
 * work has not settled within `timeoutMs`; callers must then keep the page.
 * Never rejects: a failed write is settled, not pending.
 */
export function waitForDatabaseToSettle(timeoutMs: number): Promise<boolean> {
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
        if (pendingOperations.size > 0) {
          await Promise.allSettled([...pendingOperations]);
          continue;
        }
        await delay(QUIET_WINDOW_MS);
        if (pendingOperations.size === 0) finish(true);
      }
    })();
  });
}
