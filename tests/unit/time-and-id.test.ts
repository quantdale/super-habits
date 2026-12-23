import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addLocalDays,
  buildDateRangeOldestFirst,
  diffLocalDays,
  getUtcIsoRangeForLocalDateKeys,
  inclusiveWindowStartDateKey,
  isValidDateKey,
  parseLocalDateKey,
  toDateKey,
} from '@/lib/time';
import { createId } from '@/lib/id';

describe('lib/time local calendar primitives', () => {
  it('validates real Gregorian calendar dates including leap years', () => {
    assert.equal(isValidDateKey('2024-02-29'), true);
    assert.equal(isValidDateKey('2026-02-29'), false);
    assert.equal(isValidDateKey('2026-04-31'), false);
    assert.equal(isValidDateKey('2026-13-01'), false);
    assert.equal(isValidDateKey('2026-00-10'), false);
    assert.equal(isValidDateKey('26-03-04'), false);
    assert.equal(isValidDateKey('2026-03-04T00:00:00Z'), false);
  });

  it('parses valid keys to local midnight and throws RangeError on invalid keys', () => {
    const dt = parseLocalDateKey('2026-03-15');
    assert.equal(dt.getFullYear(), 2026);
    assert.equal(dt.getMonth(), 2);
    assert.equal(dt.getDate(), 15);
    assert.equal(dt.getHours(), 0);
    assert.equal(dt.getMinutes(), 0);
    assert.equal(toDateKey(dt), '2026-03-15');

    assert.throws(() => parseLocalDateKey('2026-02-30'), RangeError);
    assert.throws(() => parseLocalDateKey('not-a-date'), RangeError);
  });

  it('shifts and diffs local days accurately across month, year, and leap boundaries', () => {
    assert.equal(addLocalDays('2024-02-28', 1), '2024-02-29');
    assert.equal(addLocalDays('2024-02-28', 2), '2024-03-01');
    assert.equal(addLocalDays('2025-12-31', 1), '2026-01-01');
    assert.equal(addLocalDays('2026-01-01', -1), '2025-12-31');

    assert.equal(diffLocalDays('2026-03-01', '2026-03-01'), 0);
    assert.equal(diffLocalDays('2026-03-01', '2026-03-15'), 14);
    assert.equal(diffLocalDays('2026-03-15', '2026-03-01'), -14);
    assert.equal(diffLocalDays('2024-01-01', '2025-01-01'), 366);
    assert.equal(diffLocalDays('2025-01-01', '2026-01-01'), 365);
  });

  it('produces half-open [start, endExclusive) UTC bounds aligned to local midnights', () => {
    const { startUtcIso, endUtcExclusiveIso } = getUtcIsoRangeForLocalDateKeys(
      '2026-06-10',
      '2026-06-10',
    );
    const start = new Date(startUtcIso);
    const end = new Date(endUtcExclusiveIso);
    assert.equal(toDateKey(start), '2026-06-10');
    assert.equal(toDateKey(end), '2026-06-11');
    assert.equal(end.getHours(), 0);
    assert.equal(end.getMinutes(), 0);
    assert.ok(end.getTime() > start.getTime());
  });

  it('builds exact N-day inclusive windows oldest-first matching inclusiveWindowStartDateKey', () => {
    const ref = new Date(2026, 2, 10, 15, 30, 0);
    const window = buildDateRangeOldestFirst(7, ref);
    assert.equal(window.length, 7);
    assert.equal(window[0], inclusiveWindowStartDateKey(7, ref));
    assert.equal(window[0], '2026-03-04');
    assert.equal(window[window.length - 1], '2026-03-10');
  });
});

describe('lib/id createId contract', () => {
  it('emits {prefix}_{ms}_{rand8} with base36 random suffix and uniqueness across rapid calls', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 64; i += 1) {
      const id = createId('todo');
      assert.match(id, /^todo_\d+_[0-9a-z]{8}$/);
      ids.add(id);
    }
    assert.equal(ids.size, 64);
  });
});
