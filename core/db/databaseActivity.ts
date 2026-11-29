import { trackPendingLocalWork } from '@/lib/pendingLocalWork';

/**
 * Database side of the pending-local-work registry (lib/pendingLocalWork.ts).
 * The handle `getDatabase()` returns is wrapped so every promise-returning
 * adapter call is registered: raw `runAsync`/`execAsync` writes and the full
 * BEGIN…COMMIT span of `withTransactionAsync`. Reads are tracked too; waiting
 * for a quick read is harmless and keeps this free of SQL parsing.
 */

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
        return isPromiseLike(result) ? trackPendingLocalWork(Promise.resolve(result)) : result;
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
