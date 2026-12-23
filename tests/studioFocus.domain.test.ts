import { afterEach, describe, expect, it } from 'vitest';
import {
  computeFocusMinutesForDateKey,
  formatFocusAmount,
  formatFocusClock,
  isLongFocusOvertime,
  isStudioFocusSession,
  LONG_OVERTIME_MIN,
  planStudioFocusLog,
  reanchorStudioFocus,
  studioFocusElapsedMs,
  toggleStudioFocus,
  type StudioFocusSession,
} from '@/features/pomodoro/pomodoro.domain';
import { toDateKey } from '@/lib/time';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const start = new Date(2026, 9, 29, 9, 0, 0).getTime();
const running = (over: Partial<StudioFocusSession> = {}): StudioFocusSession => ({
  id: 'pom_1793250000000_abcd1234',
  target: { id: 'todo_1', title: 'Write report' },
  durationMin: 25,
  startedAtMs: start,
  accumulatedMs: 0,
  resumedAtMs: start,
  ...over,
});

describe('studio focus clock', () => {
  it('counts wall time while running and freezes while paused', () => {
    const paused = toggleStudioFocus(running(), start + 10 * MIN);
    expect(paused.resumedAtMs).toBeNull();
    expect(studioFocusElapsedMs(paused, start + 500 * MIN)).toBe(10 * MIN);

    const resumed = toggleStudioFocus(paused, start + 60 * MIN);
    expect(studioFocusElapsedMs(resumed, start + 65 * MIN)).toBe(15 * MIN);
  });

  it('keeps identity, start and attribution across a pause and resume', () => {
    const { accumulatedMs: _a, resumedAtMs: _r, ...before } = running();
    const { accumulatedMs, resumedAtMs, ...after } = toggleStudioFocus(
      toggleStudioFocus(running(), start + MIN),
      start + 2 * MIN,
    );
    expect(after).toEqual(before);
    expect([accumulatedMs, resumedAtMs]).toEqual([MIN, start + 2 * MIN]);
  });

  it('stays paused, not idle, when paused in the instant it started', () => {
    const paused = toggleStudioFocus(running(), start);
    expect(paused).toMatchObject({ accumulatedMs: 0, resumedAtMs: null });
    expect(isStudioFocusSession(paused)).toBe(true);
  });

  it('never runs backwards when the device clock is corrected', () => {
    expect(studioFocusElapsedMs(running({ accumulatedMs: MIN }), start - 5 * MIN)).toBe(MIN);
  });

  it('formats short, overtime and very long clocks', () => {
    expect([0, 65, 1500, 7200, 9 * 3600 + 61].map(formatFocusClock)).toEqual([
      '00:00',
      '01:05',
      '25:00',
      '2:00:00',
      '9:01:01',
    ]);
  });

  it('writes amounts in hours and minutes, rounded as history rounds them', () => {
    expect([4, 60, 1500, 3570, 3600, 7200, 15.5 * 3600 + 7].map(formatFocusAmount)).toEqual([
      '1m',
      '1m',
      '25m',
      '1h',
      '1h',
      '2h',
      '15h 30m',
    ]);
  });
});

describe('studio focus recovery guard', () => {
  it('accepts running, overtime, paused and unlinked sessions', () => {
    expect(isStudioFocusSession(running())).toBe(true);
    expect(isStudioFocusSession(running({ target: null }))).toBe(true);
    const paused = toggleStudioFocus(running(), start + 30 * MIN);
    expect(isStudioFocusSession(paused)).toBe(true);
    expect(isStudioFocusSession({ ...paused, observedMs: 30 * MIN })).toBe(true);
  });

  it('leaves ordinary running, overtime and paused sessions untouched', () => {
    const paused = toggleStudioFocus(running({ observedMs: 30 * MIN }), start + 30 * MIN);
    expect(reanchorStudioFocus(running(), start + MIN)).toEqual(running());
    expect(reanchorStudioFocus(running(), start + 3 * DAY)).toEqual(running());
    expect(reanchorStudioFocus(paused, start + 31 * MIN)).toBe(paused);
    expect(reanchorStudioFocus(paused, start + 3 * DAY)).toBe(paused);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a foreign id', running({ id: 'todo_1' })],
    ['a blank title', running({ target: { id: 'todo_1', title: ' ' } })],
    ['a missing target', { ...running(), target: undefined }],
    ['no duration', running({ durationMin: 0 })],
    ['a fractional duration', running({ durationMin: 1.5 })],
    ['a start no date can hold', running({ startedAtMs: 9e15 })],
    ['negative progress', running({ accumulatedMs: -1 })],
    ['progress older than time itself', running({ accumulatedMs: start })],
    ['a text anchor', { ...running(), resumedAtMs: 'now' }],
    ['a negative observation', running({ observedMs: -1 })],
  ])('rejects %s', (_name, value) => {
    expect(isStudioFocusSession(value)).toBe(false);
  });
});

describe('studio focus after the device clock is set back', () => {
  /** Nothing may start, resume or end after now. */
  const expectNotAhead = (session: StudioFocusSession, now: number) => {
    expect(session.startedAtMs + studioFocusElapsedMs(session, now)).toBeLessThanOrEqual(now);
    expect(session.resumedAtMs ?? now).toBeLessThanOrEqual(now);
  };

  it.each([
    ['two hours', 2 * 60 * MIN],
    ['two days', 2 * DAY],
  ])('keeps the time already shown when a running clock drops by %s', (_name, drop) => {
    const seen = start + 10 * MIN;
    const now = seen - drop;
    const settled = reanchorStudioFocus(running(), now, seen);
    expect(settled).toMatchObject({ id: running().id, accumulatedMs: 10 * MIN, resumedAtMs: now });
    expectNotAhead(settled, now);
    // It then keeps counting, and settling twice changes nothing.
    expect(studioFocusElapsedMs(settled, now + 5 * MIN)).toBe(15 * MIN);
    expect(reanchorStudioFocus(settled, now)).toBe(settled);
  });

  it('keeps a paused session whole when its start is now in the future', () => {
    const paused = toggleStudioFocus(running(), start + 10 * MIN);
    for (const now of [start - 30 * MIN, start - 2 * DAY]) {
      const settled = reanchorStudioFocus(paused, now);
      expect(settled).toMatchObject({ accumulatedMs: 10 * MIN, resumedAtMs: null });
      expectNotAhead(settled, now);
    }
  });

  it('keeps only stored progress when nothing saw the clock run', () => {
    // Closed while running, corrected, reopened: the running stretch is unproven.
    const resumed = running({ accumulatedMs: 10 * MIN, resumedAtMs: start + 20 * MIN });
    const now = start - 2 * DAY;
    expect(reanchorStudioFocus(resumed, now).accumulatedMs).toBe(10 * MIN);
    // A stretch the open app measured itself is proven even without a pause.
    expect(reanchorStudioFocus({ ...resumed, observedMs: 14 * MIN }, now).accumulatedMs).toBe(
      14 * MIN,
    );
  });

  it('drops time that only a fast clock counted', () => {
    // 15 real minutes, then the clock jumps three days ahead and is corrected.
    const now = start + 15 * MIN;
    const live = running({ observedMs: 15 * MIN });
    expect(studioFocusElapsedMs(reanchorStudioFocus(live, now, now + 3 * DAY), now)).toBe(15 * MIN);
    const pausedAhead = toggleStudioFocus(live, now + 3 * DAY);
    const settled = reanchorStudioFocus(pausedAhead, now);
    expect(settled).toMatchObject({ startedAtMs: start, accumulatedMs: 15 * MIN });
  });

  it('keeps measured time through a correction smaller than the session', () => {
    const now = start + 5 * MIN;
    const live = running({ observedMs: 10 * MIN });
    const settled = reanchorStudioFocus(live, now, start + 10 * MIN);
    expect(studioFocusElapsedMs(settled, now)).toBe(10 * MIN);
    expectNotAhead(settled, now);
    const paused = toggleStudioFocus(live, start + 10 * MIN);
    expect(reanchorStudioFocus(paused, now).accumulatedMs).toBe(10 * MIN);
  });

  it('counts a session started on a fast clock on the corrected day', () => {
    const now = start + 15 * MIN;
    const ahead = running({ startedAtMs: start + 2 * DAY, resumedAtMs: start + 2 * DAY });
    const settled = reanchorStudioFocus(ahead, now, now + 2 * DAY);
    const plan = planStudioFocusLog({ kind: 'finish', session: toggleStudioFocus(settled, now) });
    expect(plan).toEqual({
      durationSeconds: 15 * 60,
      startedAtIso: new Date(start).toISOString(),
      endedAtIso: new Date(now).toISOString(),
    });
  });
});

describe('studio focus log plan', () => {
  it('logs active time, not the preset or the wall clock', () => {
    const session = toggleStudioFocus(
      toggleStudioFocus(toggleStudioFocus(running(), start + 10 * MIN), start + 60 * MIN),
      start + 80 * MIN + 400,
    );
    expect(planStudioFocusLog({ kind: 'finish', session })).toEqual({
      durationSeconds: 30 * 60,
      startedAtIso: new Date(start).toISOString(),
      endedAtIso: new Date(start + 30 * MIN).toISOString(),
    });
  });

  it('rounds a very short session up to one minute', () => {
    const session = toggleStudioFocus(running(), start + 4_000);
    expect(planStudioFocusLog({ kind: 'finish', session }).durationSeconds).toBe(60);
  });

  it('offers the planned length only once overtime is long', () => {
    const limit = (25 + LONG_OVERTIME_MIN) * 60;
    expect(isLongFocusOvertime(limit - 1, 25)).toBe(false);
    expect(isLongFocusOvertime(limit, 25)).toBe(true);
  });

  it('logs just the planned length from the real start, whatever was paused', () => {
    const evening = new Date(2026, 9, 29, 23, 50).getTime();
    const session = toggleStudioFocus(
      toggleStudioFocus(
        toggleStudioFocus(
          running({ startedAtMs: evening, resumedAtMs: evening }),
          evening + 5 * MIN,
        ),
        evening + 65 * MIN,
      ),
      evening + 10 * 60 * MIN,
    );
    const plan = planStudioFocusLog({ kind: 'finish', session, plannedOnly: true });
    expect(plan).toEqual({
      durationSeconds: 25 * 60,
      startedAtIso: new Date(evening).toISOString(),
      endedAtIso: new Date(evening + 25 * MIN).toISOString(),
    });
    expect(toDateKey(new Date(plan.startedAtIso))).toBe('2026-10-29');
    // It never adds time to a shorter session, and leaves the full log intact.
    const short = toggleStudioFocus(running(), start + 10 * MIN);
    expect(
      planStudioFocusLog({ kind: 'finish', session: short, plannedOnly: true }).durationSeconds,
    ).toBe(600);
    expect(planStudioFocusLog({ kind: 'finish', session }).durationSeconds).toBe(540 * 60);
  });

  it('refuses to log a session that is still running', () => {
    expect(() => planStudioFocusLog({ kind: 'finish', session: running() })).toThrow(/Freeze/);
  });

  it.each([
    ['early', 12],
    ['in overtime', 40],
  ])('credits a session finished %s after midnight to the day it started', (_name, minutes) => {
    const evening = new Date(2026, 9, 29, 23, 50).getTime();
    const session = toggleStudioFocus(
      running({ startedAtMs: evening, resumedAtMs: evening }),
      evening + minutes * MIN,
    );
    const plan = planStudioFocusLog({ kind: 'finish', session });
    const row = {
      session_type: 'focus' as const,
      started_at: plan.startedAtIso,
      duration_seconds: plan.durationSeconds,
    };
    expect(computeFocusMinutesForDateKey([row], '2026-10-29')).toBe(minutes);
    expect(computeFocusMinutesForDateKey([row], '2026-10-30')).toBe(0);
  });

  it('anchors a manual block to the day it is logged, even just after midnight', () => {
    const plan = planStudioFocusLog({
      kind: 'manual',
      id: 'pom_1793250000000_abcd1234',
      durationMin: 25,
      target: null,
      anchorMs: new Date(2026, 9, 30, 0, 5).getTime(),
    });
    expect(plan.durationSeconds).toBe(1500);
    expect(toDateKey(new Date(plan.startedAtIso))).toBe('2026-10-30');
  });
});

describe('studio focus across a daylight saving change', () => {
  const previousTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = previousTz;
  });

  it.each([
    ['clocks go forward', '2026-03-07T23:30:00-05:00', '2026-03-08T09:00:00-04:00', 8.5],
    ['clocks go back', '2026-10-31T23:30:00-04:00', '2026-11-01T09:00:00-05:00', 10.5],
  ])('logs real hours on the start day when %s', (_name, from, to, hours) => {
    process.env.TZ = 'America/New_York';
    const [startedAtMs, now] = [Date.parse(from), Date.parse(to)];
    const live = running({ startedAtMs, resumedAtMs: startedAtMs });
    // A changed offset is not a changed clock.
    expect(reanchorStudioFocus(live, now, now)).toBe(live);
    const session = toggleStudioFocus(live, now);
    const full = planStudioFocusLog({ kind: 'finish', session });
    const planned = planStudioFocusLog({ kind: 'finish', session, plannedOnly: true });
    expect([full.durationSeconds, planned.durationSeconds]).toEqual([hours * 3600, 1500]);
    for (const plan of [full, planned]) {
      expect(toDateKey(new Date(plan.startedAtIso))).toBe(from.slice(0, 10));
    }
  });
});
