const listeners = new Set<() => void>();

/**
 * Pure (non-React) notification bus fired when canonical Focus or Workout
 * active-session state is persisted or cleared in SQLite `app_meta`.
 */
export function subscribeActiveSessionChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyActiveSessionChanged(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors.
    }
  }
}
