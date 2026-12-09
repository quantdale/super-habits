import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';
import { cancelTodoReminderNotification } from '@/lib/notifications';
import { useForegroundRefresh } from '@/lib/useForegroundRefresh';
import { reconcileTodoReminders } from './todoReminderScheduler';

/**
 * Legacy native notification identifiers from retired planning screens
 * (M1 product reset). Cancelled once per native boot so upgraded Android/iOS
 * devices stop receiving reminders for screens that no longer exist.
 */
const RETIRED_NATIVE_REMINDER_IDS = [
  'weekly-review-reminder:weekly',
  'daily-plan-reminder:daily',
] as const;

/**
 * App-wide, non-blocking todo-reminder owner. Runs one diff-and-cancel
 * reconcile pass at bootstrap and on every foreground return so toggle-off,
 * restore imports, and deleted/restored-away todos never leave stale native
 * notifications behind.
 */
export function TodoReminderHost() {
  const { authBootstrapReady } = useAppBootstrapState();
  const retiredCancelledRef = useRef(false);

  const reconcile = useCallback(async () => {
    if (!authBootstrapReady) return;
    if (!retiredCancelledRef.current && Platform.OS !== 'web') {
      retiredCancelledRef.current = true;
      await Promise.allSettled(
        RETIRED_NATIVE_REMINDER_IDS.map((id) => cancelTodoReminderNotification(id)),
      );
    }
    const result = await reconcileTodoReminders();
    if (result.status === 'failed') {
      console.error('[todo-reminders] reconciliation failed', result.error);
    }
  }, [authBootstrapReady]);

  useEffect(() => {
    if (!authBootstrapReady || Platform.OS === 'web') return undefined;
    void reconcile();
  }, [authBootstrapReady, reconcile]);

  useForegroundRefresh(reconcile);

  return null;
}
