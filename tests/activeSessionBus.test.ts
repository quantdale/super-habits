import { describe, expect, it, vi } from 'vitest';
import {
  notifyActiveSessionChanged,
  subscribeActiveSessionChanged,
} from '@/core/events/activeSessionBus';

describe('activeSessionBus', () => {
  it('notifies subscribers and unsubscribes cleanly', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeActiveSessionChanged(listener);

    notifyActiveSessionChanged();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyActiveSessionChanged();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('isolates subscriber errors so other listeners still receive notifications', () => {
    const bad = vi.fn(() => {
      throw new Error('boom');
    });
    const good = vi.fn();
    const unsubBad = subscribeActiveSessionChanged(bad);
    const unsubGood = subscribeActiveSessionChanged(good);

    try {
      expect(() => notifyActiveSessionChanged()).not.toThrow();
      expect(bad).toHaveBeenCalledTimes(1);
      expect(good).toHaveBeenCalledTimes(1);
    } finally {
      unsubBad();
      unsubGood();
    }
  });
});
