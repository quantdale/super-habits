import { describe, expect, it, vi } from 'vitest';
import { dedupeActiveDailyRecurringTodos } from '@/features/todos/todos.domain';
import {
  RECENT_CAPTURE_UNDO_TTL_MS,
  pruneExpiredRecentCaptures,
  pushRecentCapture,
  undoRecentCapture,
  type RecentCapture,
} from '@/features/quick-capture/recentCaptures';
import { validateBackupSnapshotRow } from '@/core/backup/backupValidators';
import { createSequentialQueue } from '@/features/calories/quickAddQueue';

describe('M1 data integrity unit regressions', () => {
  describe('RA-PLAN-02: dedupeActiveDailyRecurringTodos', () => {
    it('counts each active daily recurring series once using its latest open occurrence', () => {
      const todos = [
        {
          id: 't1',
          completed: 0 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_1',
          due_date: '2026-12-06',
          created_at: '2026-12-06T08:00:00.000Z',
        },
        {
          id: 't2',
          completed: 0 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_1',
          due_date: '2026-12-08',
          created_at: '2026-12-08T08:00:00.000Z',
        },
        {
          id: 't3',
          completed: 0 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_1',
          due_date: '2026-12-07',
          created_at: '2026-12-07T08:00:00.000Z',
        },
        {
          id: 't4',
          completed: 0 as const,
          recurrence: null,
          recurrence_id: null,
          due_date: '2026-12-08',
          created_at: '2026-12-08T09:00:00.000Z',
        },
        {
          id: 't5',
          completed: 0 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_2',
          due_date: '2026-12-08',
          created_at: '2026-12-08T10:00:00.000Z',
        },
      ];

      const deduped = dedupeActiveDailyRecurringTodos(todos);
      expect(deduped.map((t) => t.id)).toEqual(['t2', 't4', 't5']);
    });

    it('preserves completed recurring history rows untouched', () => {
      const todos = [
        {
          id: 't1',
          completed: 1 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_1',
          due_date: '2026-12-07',
          created_at: '2026-12-07T08:00:00.000Z',
        },
        {
          id: 't2',
          completed: 0 as const,
          recurrence: 'daily',
          recurrence_id: 'rec_1',
          due_date: '2026-12-08',
          created_at: '2026-12-08T08:00:00.000Z',
        },
      ];

      expect(dedupeActiveDailyRecurringTodos(todos).map((t) => t.id)).toEqual(['t1', 't2']);
    });
  });

  describe('RA-PLAN-06: session-only 60s Quick Capture undo expiry', () => {
    it('allows undo within 60 seconds and refuses expired captures without running undo', async () => {
      const undoFresh = vi.fn(async () => undefined);
      const undoExpired = vi.fn(async () => undefined);
      const baseMs = 1_700_000_000_000;

      const fresh: RecentCapture = {
        key: 'todo:1',
        label: 'Task · Fresh',
        createdAtMs: baseMs,
        undo: undoFresh,
      };
      const expired: RecentCapture = {
        key: 'todo:2',
        label: 'Task · Stale',
        createdAtMs: baseMs - RECENT_CAPTURE_UNDO_TTL_MS - 1,
        undo: undoExpired,
      };

      const resExpired = await undoRecentCapture([fresh, expired], 'todo:2', baseMs);
      expect(resExpired).toEqual({ removed: true, expired: true });
      expect(undoExpired).not.toHaveBeenCalled();

      const resFresh = await undoRecentCapture([fresh], 'todo:1', baseMs + 59_000);
      expect(resFresh).toEqual({ removed: true, expired: false });
      expect(undoFresh).toHaveBeenCalledTimes(1);

      expect(pruneExpiredRecentCaptures([fresh, expired], baseMs).map((e) => e.key)).toEqual([
        'todo:1',
      ]);
      const pushed = pushRecentCapture(
        [expired],
        { key: 'todo:3', label: 'Task · New', createdAtMs: baseMs, undo: vi.fn() },
        baseMs,
      );
      expect(pushed.map((e) => e.key)).toEqual(['todo:3']);
    });
  });

  describe('RA-BKP-04: structural reward backup validation', () => {
    it('accepts retired/historical quest IDs and badge families while rejecting negative XP', () => {
      const retiredQuest = validateBackupSnapshotRow('gamification_quests', {
        id: '2026-10-17:retired_quest_2025',
        date_key: '2026-10-17',
        quest_id: 'retired_quest_2025',
        completed_at: '2026-10-17T12:00:00.000Z',
      });
      expect(retiredQuest.ok).toBe(true);

      const retiredBadge = validateBackupSnapshotRow('gamification_badges', {
        id: 'legacy_garden:4',
        badge_id: 'legacy_garden:4',
        family: 'legacy_garden',
        tier: 4,
        unlocked_at: '2026-10-17T12:00:00.000Z',
        date_key: '2026-10-17',
      });
      expect(retiredBadge.ok).toBe(true);

      const negativeXp = validateBackupSnapshotRow('gamification_events', {
        id: 'gxp_1792195200000_00000099',
        event_kind: 'quest',
        source_key: '2026-10-17:retired_quest_2025',
        date_key: '2026-10-17',
        xp: -1,
        created_at: '2026-10-17T12:00:00.000Z',
      });
      expect(negativeXp.ok).toBe(false);
    });
  });

  describe('RA-WRK-09: QuickAddKcal FIFO sequential queue', () => {
    it('executes rapid back-to-back taps in FIFO order and continues after a single failure', async () => {
      const queue = createSequentialQueue();
      const order: string[] = [];
      let releaseFirst!: () => void;
      const firstGate = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      const errors: unknown[] = [];

      const p1 = queue.enqueue(
        async () => {
          order.push('start-100');
          await firstGate;
          order.push('end-100');
        },
        { onError: (e) => errors.push(e) },
      );
      const p2 = queue.enqueue(
        async () => {
          order.push('fail-200');
          throw new Error('simulated write error');
        },
        { onError: (e) => errors.push(e) },
      );
      const p3 = queue.enqueue(
        async () => {
          order.push('done-300');
        },
        { onError: (e) => errors.push(e) },
      );

      expect(queue.getPendingCount()).toBe(3);
      releaseFirst();
      await Promise.all([p1, p2, p3]);

      expect(order).toEqual(['start-100', 'end-100', 'fail-200', 'done-300']);
      expect(errors).toHaveLength(1);
      expect(queue.getPendingCount()).toBe(0);
    });
  });
});
