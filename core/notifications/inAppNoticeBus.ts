import type { AppNotice } from '@/core/notifications/inAppNotices.types';

type InAppNoticeListener = (notice: AppNotice) => void;

const listeners = new Set<InAppNoticeListener>();

/**
 * Broadcast an in-app notice from data-layer orchestrators (such as canonical
 * M3 Linked Actions emitters for Nutrition, Workout, and Focus) so the mounted
 * InAppNoticeProvider surfaces it without requiring every screen to thread
 * notice arrays back manually.
 */
export function emitInAppNotice(notice: AppNotice): void {
  for (const listener of listeners) {
    try {
      listener(notice);
    } catch {
      // Listener errors must never break the emitting write path.
    }
  }
}

export function subscribeInAppNotices(listener: InAppNoticeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
