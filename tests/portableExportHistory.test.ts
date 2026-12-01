import { describe, expect, it } from 'vitest';
import {
  describeLastPortableExport,
  PORTABLE_EXPORT_STALE_DAYS,
} from '@/core/portable/portableExportHistory';

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('describeLastPortableExport', () => {
  it('returns nothing when there is no valid export record', () => {
    expect(describeLastPortableExport(null, local(2026, 12, 2))).toBeNull();
    expect(describeLastPortableExport('not a date', local(2026, 12, 2))).toBeNull();
  });

  it('counts local calendar days, not 24h windows', () => {
    const now = local(2026, 12, 2, 0);
    expect(describeLastPortableExport(local(2026, 12, 1, 23).toISOString(), now)?.text).toBe(
      'Last export from this device: yesterday.',
    );
    expect(describeLastPortableExport(local(2026, 12, 2, 0).toISOString(), now)?.text).toBe(
      'Last export from this device: today.',
    );
    expect(describeLastPortableExport(local(2026, 11, 25).toISOString(), now)).toEqual({
      text: 'Last export from this device: 7 days ago.',
      stale: false,
    });
  });

  it('asks for a fresh export once the copy is stale', () => {
    const now = local(2026, 12, 20);
    const old = new Date(now);
    old.setDate(old.getDate() - PORTABLE_EXPORT_STALE_DAYS);
    const result = describeLastPortableExport(old.toISOString(), now);
    expect(result?.stale).toBe(true);
    expect(result?.text).toBe(
      `Last export from this device: ${PORTABLE_EXPORT_STALE_DAYS} days ago. Export a fresh copy so recent changes are not lost.`,
    );
  });

  it('reads a future timestamp (clock moved back) as today', () => {
    expect(
      describeLastPortableExport(local(2026, 12, 5).toISOString(), local(2026, 12, 2))?.text,
    ).toBe('Last export from this device: today.');
  });
});
