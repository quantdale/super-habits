import { afterEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

describe('project dates', () => {
  const originalZone = process.env.TZ;

  afterEach(() => {
    vi.useRealTimers();
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });

  it('keeps a stored target date usable after moving to a zone that skipped that calendar day', async () => {
    process.env.TZ = 'Pacific/Honolulu';
    const db = await freshDatabase();
    try {
      const projects = await import('@/features/projects/projects.data');
      const { computeTargetDateCountdown } = await import('@/features/projects/projects.domain');
      const id = await projects.addProject({ name: 'Travel project', targetDate: '2011-12-30' });
      const targetDate = (await projects.getProject(id))?.target_date;
      expect(targetDate).toBe('2011-12-30');

      // Samoa moved across the date line and went straight from Dec 29 to Dec 31.
      process.env.TZ = 'Pacific/Apia';
      expect(new Date(2011, 11, 30).getDate()).toBe(31);
      expect(computeTargetDateCountdown(targetDate, '2011-12-31')?.label).toBe('1 day overdue');
      await projects.updateProject(id, { name: 'Renamed after travel', targetDate });
      expect(await projects.getProject(id)).toMatchObject({
        name: 'Renamed after travel',
        target_date: '2011-12-30',
      });
    } finally {
      await db.closeAsync();
    }
  });

  it('records completion at the local midnight before a DST jump and preserves that instant', async () => {
    process.env.TZ = 'America/New_York';
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-08T04:59:00.000Z'));
    const db = await freshDatabase();
    try {
      const projects = await import('@/features/projects/projects.data');
      const { toDateKey } = await import('@/lib/time');
      expect(toDateKey()).toBe('2026-03-07');
      const id = await projects.addProject({ name: 'Spring project', targetDate: '2026-03-08' });

      vi.setSystemTime(new Date('2026-03-08T05:00:00.000Z'));
      await projects.setProjectStatus(id, 'completed');
      const row = await projects.getProject(id);
      expect(row).toMatchObject({
        target_date: '2026-03-08',
        completed_at: '2026-03-08T05:00:00.000Z',
      });
      expect(toDateKey(new Date(row!.completed_at!))).toBe('2026-03-08');

      vi.setSystemTime(new Date('2026-03-08T07:30:00.000Z'));
      await projects.updateProject(id, { name: 'After the DST jump' });
      expect((await projects.getProject(id))?.completed_at).toBe(row?.completed_at);
      process.env.TZ = 'Pacific/Honolulu';
      expect((await projects.getProject(id))?.target_date).toBe('2026-03-08');
      expect(toDateKey(new Date(row!.completed_at!))).toBe('2026-03-07');
    } finally {
      await db.closeAsync();
    }
  });
});
