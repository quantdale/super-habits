import { describe, expect, it } from 'vitest';
import {
  computeFocusMinutesForDateKey,
  formatFocusClock,
  isStudioFocusSession,
  planStudioFocusLog,
  studioFocusElapsedMs,
  toggleStudioFocus,
  type StudioFocusSession,
} from '@/features/pomodoro/pomodoro.domain';
import { toDateKey } from '@/lib/time';

const MIN = 60_000;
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
    expect(isStudioFocusSession(paused, start)).toBe(true);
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
});

describe('studio focus recovery guard', () => {
  it('accepts running, overtime, paused and unlinked sessions', () => {
    expect(isStudioFocusSession(running(), start + MIN)).toBe(true);
    expect(isStudioFocusSession(running(), start + 3 * 24 * 60 * MIN)).toBe(true);
    expect(isStudioFocusSession(running({ target: null }), start)).toBe(true);
    const paused = toggleStudioFocus(running(), start + 30 * MIN);
    expect(isStudioFocusSession(paused, start + 31 * MIN)).toBe(true);
    // The clock was then set back an hour. The session is still real.
    expect(isStudioFocusSession(paused, start - 30 * MIN)).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a foreign id', running({ id: 'todo_1' })],
    ['a blank title', running({ target: { id: 'todo_1', title: ' ' } })],
    ['a missing target', { ...running(), target: undefined }],
    ['no duration', running({ durationMin: 0 })],
    ['a fractional duration', running({ durationMin: 1.5 })],
    ['a start far in the future', running({ startedAtMs: start + 72 * 60 * MIN })],
    ['negative progress', running({ accumulatedMs: -1 })],
    ['more progress than time passed', running({ accumulatedMs: 72 * 60 * MIN })],
    ['a text anchor', { ...running(), resumedAtMs: 'now' }],
  ])('rejects %s', (_name, value) => {
    expect(isStudioFocusSession(value, start)).toBe(false);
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
