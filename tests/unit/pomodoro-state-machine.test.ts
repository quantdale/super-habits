import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applySettingsToTimerState,
  BUILT_IN_PRESETS,
  computeResumeDeadlineIso,
  DEFAULT_SETTINGS,
  getNextMode,
  normalizePomodoroPresets,
  normalizePomodoroSettings,
  planActiveTimerReconcile,
  planSessionCompletion,
  resolveAnchoredFocusSessionWindow,
} from '@/features/pomodoro/pomodoro.domain';
import { toDateKey } from '@/lib/time';

describe('features/pomodoro/pomodoro.domain timer state machine', () => {
  it('normalizes corrupt settings and guarantees built-in presets always survive', () => {
    assert.deepEqual(
      normalizePomodoroSettings({
        focusMinutes: 999,
        shortBreakMinutes: 0,
        longBreakMinutes: 20,
        sessionsBeforeLongBreak: 1,
      }),
      {
        focusMinutes: DEFAULT_SETTINGS.focusMinutes,
        shortBreakMinutes: DEFAULT_SETTINGS.shortBreakMinutes,
        longBreakMinutes: 20,
        sessionsBeforeLongBreak: DEFAULT_SETTINGS.sessionsBeforeLongBreak,
      },
    );

    const presets = normalizePomodoroPresets([
      { id: 'ppre_1', name: '  Custom  ', focusMinutes: 40 },
    ]);
    const ids = new Set(presets.map((p) => p.id));
    assert.equal(ids.has('ppre_1'), true);
    for (const builtin of BUILT_IN_PRESETS) {
      assert.equal(ids.has(builtin.id), true);
    }
  });

  it('applies settings only while idle and transitions focus/break cycles with active-time logging', () => {
    const nextSettings = { ...DEFAULT_SETTINGS, focusMinutes: 30 };
    assert.equal(
      applySettingsToTimerState(nextSettings, {
        currentMode: 'focus',
        isRunning: false,
        isPaused: false,
        totalSeconds: 1500,
        remaining: 1500,
      }).remaining,
      1800,
    );
    assert.equal(
      applySettingsToTimerState(nextSettings, {
        currentMode: 'focus',
        isRunning: false,
        isPaused: true,
        totalSeconds: 1500,
        remaining: 900,
      }).remaining,
      900,
    );

    assert.equal(getNextMode('focus', 0, DEFAULT_SETTINGS), 'short_break');
    assert.equal(getNextMode('focus', 3, DEFAULT_SETTINGS), 'short_break');
    assert.equal(getNextMode('focus', 4, DEFAULT_SETTINGS), 'long_break');
    assert.equal(getNextMode('long_break', 0, DEFAULT_SETTINGS), 'focus');

    const focusPlan = planSessionCompletion({
      mode: 'focus',
      startedAtIso: '2026-04-10T10:00:00.000Z',
      totalSeconds: 1500,
      completedFocus: 3,
      settings: DEFAULT_SETTINGS,
      preset: BUILT_IN_PRESETS[0],
    });
    assert.equal(focusPlan.nextMode, 'long_break');
    assert.equal(focusPlan.nextCompletedFocus, 4);
    assert.deepEqual(focusPlan.log, {
      startedAtIso: '2026-04-10T10:00:00.000Z',
      endedAtIso: '2026-04-10T10:25:00.000Z',
      durationSeconds: 1500,
    });

    const breakPlan = planSessionCompletion({
      mode: 'long_break',
      startedAtIso: '2026-04-10T10:25:00.000Z',
      totalSeconds: 900,
      completedFocus: 4,
      settings: DEFAULT_SETTINGS,
      preset: BUILT_IN_PRESETS[0],
    });
    assert.equal(breakPlan.log, null);
    assert.equal(breakPlan.nextMode, 'focus');
    assert.equal(breakPlan.nextCompletedFocus, 0);
  });

  it('reconciles active timer intents safely across pause, resume, malformed deadline, and completion', () => {
    const startedAtIso = '2026-04-10T10:00:00.000Z';
    const nowAfter25m = Date.parse('2026-04-10T10:26:00.000Z');

    // Already logged row wins over everything.
    assert.equal(
      planActiveTimerReconcile(
        {
          startedAtIso,
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: 'n1',
        },
        true,
        nowAfter25m,
      ).kind,
      'already-logged',
    );

    // Paused timer never auto-completes even past nominal start + totalSeconds.
    assert.equal(
      planActiveTimerReconcile(
        {
          startedAtIso,
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'paused',
          pausedRemainingSeconds: 600,
        },
        false,
        nowAfter25m,
      ).kind,
      'interrupted',
    );

    // Malformed runningDeadlineIso fails closed to interrupted rather than falling back.
    assert.equal(
      planActiveTimerReconcile(
        {
          startedAtIso,
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'running',
          runningDeadlineIso: 'not-an-iso',
        },
        false,
        nowAfter25m,
      ).kind,
      'interrupted',
    );

    // Resumed session uses new deadline so paused time never counts as focus.
    const resumeAtMs = Date.parse('2026-04-10T10:25:00.000Z');
    const resumeDeadline = computeResumeDeadlineIso(resumeAtMs, 1200);
    assert.equal(
      planActiveTimerReconcile(
        {
          startedAtIso,
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'running',
          runningDeadlineIso: resumeDeadline,
        },
        false,
        nowAfter25m,
      ).kind,
      'interrupted',
    );
    assert.equal(
      planActiveTimerReconcile(
        {
          startedAtIso,
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'running',
          runningDeadlineIso: resumeDeadline,
        },
        false,
        Date.parse(resumeDeadline),
      ).kind,
      'complete-unlogged',
    );
  });

  it('clamps anchored focus sessions to local midnight so early-morning logs stay on the anchor day', () => {
    const anchor = new Date(2026, 3, 10, 0, 8, 0, 0); // 00:08 local
    const { startedAtIso, endedAtIso } = resolveAnchoredFocusSessionWindow(anchor, 25 * 60);
    assert.equal(toDateKey(new Date(startedAtIso)), '2026-04-10');
    assert.equal(Date.parse(endedAtIso) - Date.parse(startedAtIso), 25 * 60 * 1000);
  });
});
