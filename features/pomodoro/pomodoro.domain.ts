import type { PomodoroSession } from './types';
import type { HeatmapDay } from '@/features/shared/activityTypes';
import {
  buildDateRangeOldestFirst,
  dateKeyToLocalDate,
  timestampToLocalDateKey,
  toDateKey,
} from '@/lib/time';

export type PomodoroMode = 'focus' | 'short_break' | 'long_break';

export type PomodoroSettings = {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
};

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : fallback;
}

/** Normalize persisted settings so malformed app_meta JSON cannot poison timer state. */
export function normalizePomodoroSettings(value: unknown): PomodoroSettings {
  const candidate = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    focusMinutes: boundedInteger(candidate.focusMinutes, DEFAULT_SETTINGS.focusMinutes, 1, 120),
    shortBreakMinutes: boundedInteger(
      candidate.shortBreakMinutes,
      DEFAULT_SETTINGS.shortBreakMinutes,
      1,
      60,
    ),
    longBreakMinutes: boundedInteger(
      candidate.longBreakMinutes,
      DEFAULT_SETTINGS.longBreakMinutes,
      1,
      120,
    ),
    sessionsBeforeLongBreak: boundedInteger(
      candidate.sessionsBeforeLongBreak,
      DEFAULT_SETTINGS.sessionsBeforeLongBreak,
      2,
      10,
    ),
  };
}

export function applySettingsToTimerState(
  nextSettings: PomodoroSettings,
  state: {
    currentMode: PomodoroMode;
    isRunning: boolean;
    isPaused: boolean;
    totalSeconds: number;
    remaining: number;
  },
): { settings: PomodoroSettings; totalSeconds: number; remaining: number } {
  if (state.isRunning || state.isPaused) {
    return {
      settings: nextSettings,
      totalSeconds: state.totalSeconds,
      remaining: state.remaining,
    };
  }

  const duration = getModeDuration(state.currentMode, nextSettings);
  return { settings: nextSettings, totalSeconds: duration, remaining: duration };
}

/**
 * Get duration in seconds for a given mode and settings.
 */
export function getModeDuration(mode: PomodoroMode, settings: PomodoroSettings): number {
  switch (mode) {
    case 'focus':
      return settings.focusMinutes * 60;
    case 'short_break':
      return settings.shortBreakMinutes * 60;
    case 'long_break':
      return settings.longBreakMinutes * 60;
  }
}

/**
 * Copy for the end-of-countdown notification of one mode. Pure so the
 * start sequence and the resume path schedule identical wording.
 */
export function timerEndNotificationCopy(mode: PomodoroMode): {
  title: string;
  body: string;
} {
  switch (mode) {
    case 'focus':
      return { title: 'Focus complete', body: 'Great work. Time for a short break.' };
    case 'short_break':
      return { title: 'Break complete', body: 'Ready for another focus session.' };
    case 'long_break':
      return { title: 'Long break complete', body: 'Start a new focus round when you are ready.' };
  }
}

/**
 * Get the next mode in the classic Pomodoro sequence.
 *
 * completedFocusSessions: how many focus sessions have been
 * completed in the current cycle (resets after long break).
 *
 * Sequence:
 *   focus(1) → short_break → focus(2) → short_break →
 *   focus(3) → short_break → focus(4) → long_break → repeat
 */
export function getNextMode(
  currentMode: PomodoroMode,
  completedFocusSessions: number,
  settings: PomodoroSettings,
): PomodoroMode {
  if (currentMode === 'short_break' || currentMode === 'long_break') {
    return 'focus';
  }
  // currentMode === "focus"
  // Guard: at least one session must be completed before
  // a long break can be suggested (0 % N === 0 for all N).
  if (
    completedFocusSessions > 0 &&
    completedFocusSessions % settings.sessionsBeforeLongBreak === 0
  ) {
    return 'long_break';
  }
  return 'short_break';
}

export function getModeLabel(mode: PomodoroMode): string {
  switch (mode) {
    case 'focus':
      return 'Focus';
    case 'short_break':
      return 'Short Break';
    case 'long_break':
      return 'Long Break';
  }
}

/**
 * Returns a Tailwind color class prefix for each mode.
 * Used to tint the timer display and progress bar.
 */
export function getModeColor(mode: PomodoroMode): { bg: string; text: string; bar: string } {
  switch (mode) {
    case 'focus':
      return { bg: 'bg-brand-500', text: 'text-brand-500', bar: 'bg-brand-500' };
    case 'short_break':
      return { bg: 'bg-emerald-500', text: 'text-emerald-500', bar: 'bg-emerald-500' };
    case 'long_break':
      return { bg: 'bg-violet-500', text: 'text-violet-500', bar: 'bg-violet-500' };
  }
}

/**
 * Format completed session length for the garden grid (e.g. "25m", "45s").
 */
export function formatSessionDuration(seconds: number): string {
  if (seconds >= 60) return `${Math.round(seconds / 60)}m`;
  return `${seconds}s`;
}

/**
 * Format a pomodoro session for display in the garden grid tooltip.
 * Returns "Today 14:30" or "Mar 21 09:15".
 */
export function formatSessionTime(startedAt: string): string {
  const date = new Date(startedAt);
  const today = new Date();
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  const time = date.toLocaleTimeString('en', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (isToday) return `Today ${time}`;
  return (
    date.toLocaleDateString('en', {
      month: 'short',
      day: 'numeric',
    }) + ` ${time}`
  );
}

export function buildPomodoroHeatmapDays(
  sessions: PomodoroSession[],
  days: number = 364,
): HeatmapDay[] {
  const map = new Map<string, number>();
  for (const s of sessions) {
    // Break rows never count toward the focus heatmap/streak.
    if (!isFocusSession(s)) continue;
    const key = timestampToLocalDateKey(s.started_at);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return buildDateRangeOldestFirst(days).map((dateKey) => {
    const count = map.get(dateKey) ?? 0;
    return {
      dateKey,
      value: count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3,
    };
  });
}

/** Consecutive days with activity, counting from today backward (today-grace RA-FOC-05). */
export function computePomodoroStreakFromHeatmapDays(heatmapDays: HeatmapDay[]): number {
  if (heatmapDays.length === 0) return 0;
  let streak = 0;
  let start = heatmapDays.length - 1;
  // Today-grace (RA-FOC-05): if today has no focus session yet, preserve the
  // active streak ending yesterday until today ends.
  if (heatmapDays[start].value === 0 && start > 0) {
    start -= 1;
  }
  for (let i = start; i >= 0; i--) {
    if (heatmapDays[i].value > 0) streak++;
    else break;
  }
  return streak;
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

export type PomodoroPreset = {
  id: string;
  name: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  /** Automatically begin the suggested break when a focus session completes. */
  autoStartBreaks: boolean;
  /** Automatically begin the next focus when a break completes. */
  autoStartFocus: boolean;
};

export const BUILT_IN_PRESETS: PomodoroPreset[] = [
  {
    id: 'classic',
    name: 'Classic',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
  },
  {
    id: 'deep',
    name: 'Deep Work',
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 30,
    sessionsBeforeLongBreak: 2,
    autoStartBreaks: true,
    autoStartFocus: false,
  },
  {
    id: 'sprint',
    name: 'Sprint',
    focusMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
    sessionsBeforeLongBreak: 4,
    autoStartBreaks: true,
    autoStartFocus: true,
  },
];

function normalizePreset(
  candidate: Record<string, unknown>,
  fallback: PomodoroPreset,
): PomodoroPreset {
  const name =
    typeof candidate.name === 'string' && candidate.name.trim().length > 0
      ? candidate.name.trim().slice(0, 40)
      : fallback.name;
  return {
    id: typeof candidate.id === 'string' && candidate.id.length > 0 ? candidate.id : fallback.id,
    name,
    focusMinutes: boundedInteger(candidate.focusMinutes, fallback.focusMinutes, 1, 120),
    shortBreakMinutes: boundedInteger(
      candidate.shortBreakMinutes,
      fallback.shortBreakMinutes,
      1,
      60,
    ),
    longBreakMinutes: boundedInteger(candidate.longBreakMinutes, fallback.longBreakMinutes, 1, 120),
    sessionsBeforeLongBreak: boundedInteger(
      candidate.sessionsBeforeLongBreak,
      fallback.sessionsBeforeLongBreak,
      2,
      10,
    ),
    autoStartBreaks:
      typeof candidate.autoStartBreaks === 'boolean'
        ? candidate.autoStartBreaks
        : fallback.autoStartBreaks,
    autoStartFocus:
      typeof candidate.autoStartFocus === 'boolean'
        ? candidate.autoStartFocus
        : fallback.autoStartFocus,
  };
}

/**
 * Normalize persisted preset JSON so malformed AsyncStorage data cannot poison
 * the timer. Built-in presets always survive (matched by id); unrecognized or
 * malformed entries are dropped. Returns the built-in set when nothing valid
 * remains.
 */
export function normalizePomodoroPresets(value: unknown): PomodoroPreset[] {
  if (!Array.isArray(value)) return [...BUILT_IN_PRESETS];
  const byId = new Map(BUILT_IN_PRESETS.map((p) => [p.id, p]));
  const result: PomodoroPreset[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const candidate = raw as Record<string, unknown>;
    if (typeof candidate.id !== 'string') continue;
    const fallback = byId.get(candidate.id) ?? {
      id: candidate.id,
      name: 'Custom',
      ...DEFAULT_SETTINGS,
      autoStartBreaks: false,
      autoStartFocus: false,
    };
    const preset = normalizePreset(candidate, fallback);
    if (seen.has(preset.id)) continue;
    seen.add(preset.id);
    result.push(preset);
  }
  for (const builtin of BUILT_IN_PRESETS) {
    if (!seen.has(builtin.id)) result.push(builtin);
  }
  return result;
}

export function findPresetById(
  presets: PomodoroPreset[],
  id: string | null | undefined,
): PomodoroPreset | null {
  if (!id) return null;
  return presets.find((p) => p.id === id) ?? null;
}

/**
 * Whether the timer should automatically begin the suggested next mode after
 * the current one completes. Breaks follow `autoStartBreaks`, focus follows
 * `autoStartFocus`.
 */
export function shouldAutoStartNext(completedMode: PomodoroMode, preset: PomodoroPreset): boolean {
  return completedMode === 'focus' ? preset.autoStartBreaks : preset.autoStartFocus;
}

/** First preset whose durations exactly match the given settings, or null. */
export function matchPresetBySettings(
  presets: PomodoroPreset[],
  settings: PomodoroSettings,
): PomodoroPreset | null {
  return (
    presets.find(
      (p) =>
        p.focusMinutes === settings.focusMinutes &&
        p.shortBreakMinutes === settings.shortBreakMinutes &&
        p.longBreakMinutes === settings.longBreakMinutes &&
        p.sessionsBeforeLongBreak === settings.sessionsBeforeLongBreak,
    ) ?? null
  );
}

/**
 * Whether a rejected preset selection may hand the timer back to the preset
 * that governed it before the press.
 *
 * The governing preset is frozen with an accepted session: `planSessionCompletion`
 * reads it to decide whether the next mode auto-starts, and the re-sync effect
 * deliberately refuses to repair it while a session owns the clock. So a
 * rejection that lands AFTER Start must leave the governing preset alone —
 * restoring it would silently strip the running session's auto-start
 * (Sprint -> break auto-start, for example) and hand the user a rhythm they
 * never chose. Only an idle timer may be reverted.
 */
export function shouldRestoreGoverningPreset(sessionActive: boolean): boolean {
  return !sessionActive;
}

/**
 * Resolve the preset that drives timer BEHAVIOR (auto-start flags): the stored
 * selection when valid, else the preset whose durations match the current
 * settings, else Classic. The duration-match fallback fixes the silent-Classic
 * gap where saved durations matching e.g. Deep Work kept auto-start off.
 */
export function resolveActivePreset(
  presets: PomodoroPreset[],
  activePresetId: string | null | undefined,
  settings: PomodoroSettings,
): PomodoroPreset {
  return (
    findPresetById(presets, activePresetId) ??
    matchPresetBySettings(presets, settings) ??
    BUILT_IN_PRESETS[0]
  );
}

// ---------------------------------------------------------------------------
// Session completion planning (pure extraction of the timer's completion path)
// ---------------------------------------------------------------------------

export type CompletedFocusLogPlan = {
  startedAtIso: string;
  /**
   * Active-time semantics: `started_at + duration_seconds`, NOT the wall-clock
   * moment the JS interval observed zero. Pauses and background-tab throttling
   * shift wall clock but never change nominal duration (see pomodoro.data.ts).
   */
  endedAtIso: string;
  durationSeconds: number;
};

export type SessionCompletionPlan = {
  /** Row to insert; null for breaks (breaks are never logged). */
  log: CompletedFocusLogPlan | null;
  nextMode: PomodoroMode;
  nextDurationSeconds: number;
  nextCompletedFocus: number;
  autoStartNext: boolean;
};

/**
 * Pure completion path for one finished countdown. Called by the screen when
 * the remaining ref crosses zero; because it is pure, an accidental double
 * invocation produces identical plans and cannot itself duplicate rows.
 */
export function planSessionCompletion(input: {
  mode: PomodoroMode;
  startedAtIso: string | null;
  totalSeconds: number;
  completedFocus: number;
  settings: PomodoroSettings;
  preset: PomodoroPreset;
}): SessionCompletionPlan {
  const log: CompletedFocusLogPlan | null =
    input.mode === 'focus' && input.startedAtIso !== null
      ? {
          startedAtIso: input.startedAtIso,
          endedAtIso: new Date(
            new Date(input.startedAtIso).getTime() + input.totalSeconds * 1000,
          ).toISOString(),
          durationSeconds: input.totalSeconds,
        }
      : null;

  const nextCompletedFocus =
    input.mode === 'focus'
      ? input.completedFocus + 1
      : input.mode === 'long_break'
        ? 0
        : input.completedFocus;
  const nextMode = getNextMode(input.mode, nextCompletedFocus, input.settings);

  return {
    log,
    nextMode,
    nextDurationSeconds: getModeDuration(nextMode, input.settings),
    nextCompletedFocus,
    autoStartNext: shouldAutoStartNext(input.mode, input.preset),
  };
}

// ---------------------------------------------------------------------------
// Crash/reload reconciliation planning (durable active-timer intent)
// ---------------------------------------------------------------------------

/** Durable intent persisted at start so a killed process can be reconciled. */
export type ActiveTimerIntent = {
  /**
   * When this session's FIRST Start was pressed. This is the session IDENTITY
   * used for logging and attribution; it is never rewritten by a pause/resume
   * (`AUD-SH10-A`).
   */
  startedAtIso: string;
  mode: PomodoroMode;
  /**
   * The session's configured length. Kept for the logged duration; it is NOT
   * the countdown deadline.
   */
  totalSeconds: number;
  completedFocus: number;
  notificationId: string | null;
  /**
   * Frozen countdown while the timer is paused; null while running. Legacy
   * intents persisted before pausing was durable omit the field entirely.
   */
  pausedRemainingSeconds?: number | null;
  /**
   * When the RUNNING countdown will reach zero (`AUD-SH10-A`).
   *
   * The audited defect: the intent stored only `startedAtIso` plus
   * `totalSeconds`, so the nominal deadline was always
   * `startedAt + totalSeconds`. A session started at 01:00, run five minutes,
   * paused twenty and resumed at 01:25 kept the 01:25 deadline from the
   * ORIGINAL start — a restart at 01:26 then reconciled as
   * `complete-unlogged` although only 300 of 1500 seconds had actually run.
   *
   * This field separates identity (above) from the deadline (here). Resume
   * recomputes it from the frozen remainder (`now + pausedRemainingSeconds`), so
   * paused time is never counted as focus. Absent on legacy intents, which fall
   * back to the historical `startedAt + totalSeconds` reading.
   */
  runningDeadlineIso?: string | null;
  /** Explicit Option A timer state ('running' | 'paused'); absent on legacy intents. */
  state?: 'running' | 'paused';
  /** Optional associated Task/Habit carried through boot-time completion. */
  linkedTodoId?: string | null;
  linkedTodoTitle?: string | null;
  linkedHabitId?: string | null;
  linkedHabitName?: string | null;
};

export type ActiveTimerReconciliation =
  | { kind: 'already-logged'; notificationId: string | null }
  | { kind: 'complete-unlogged'; notificationId: string | null }
  | { kind: 'interrupted'; notificationId: string | null };

/**
 * Decide what happened to a session whose process died mid-run.
 * - Row already logged → completion survived; only cycle position needs restore.
 * - Paused when the process died → interrupted; the frozen clock never elapsed.
 * - Focus countdown passed with no row → honor the completed focus.
 * - Anything else → interrupted mid-session; per product contract interrupted
 *   sessions are never logged, so surface a notice and cancel the orphan OS
 *   notification.
 */
export function planActiveTimerReconcile(
  intent: ActiveTimerIntent,
  hasLoggedRow: boolean,
  nowMs: number,
): ActiveTimerReconciliation {
  if (hasLoggedRow) return { kind: 'already-logged', notificationId: intent.notificationId };
  // A paused session's countdown was frozen when the process died, so its
  // nominal deadline is meaningless: it can never be honored as complete.
  if (intent.state === 'paused' || intent.pausedRemainingSeconds != null) {
    return { kind: 'interrupted', notificationId: intent.notificationId };
  }
  // A malformed non-null running deadline must never fall back to
  // startedAt + totalSeconds and falsely auto-complete.
  if (
    intent.runningDeadlineIso != null &&
    (typeof intent.runningDeadlineIso !== 'string' ||
      !Number.isFinite(Date.parse(intent.runningDeadlineIso)))
  ) {
    return { kind: 'interrupted', notificationId: intent.notificationId };
  }
  const endMs = resolveRunningDeadlineMs(intent);
  if (intent.mode === 'focus' && Number.isFinite(endMs) && nowMs >= endMs) {
    return { kind: 'complete-unlogged', notificationId: intent.notificationId };
  }
  return { kind: 'interrupted', notificationId: intent.notificationId };
}

/**
 * The moment this session's RUNNING countdown reaches zero (`AUD-SH10-A`).
 *
 * Prefers the durable `runningDeadlineIso` written by start/resume. Legacy
 * intents (persisted before the deadline was separated from identity) fall back
 * to the historical `startedAt + totalSeconds`, which is the only reading those
 * records support.
 *
 * @param intent the durable active-timer intent
 */
export function resolveRunningDeadlineMs(intent: ActiveTimerIntent): number {
  if (intent.runningDeadlineIso != null) {
    const parsed = new Date(intent.runningDeadlineIso).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return new Date(intent.startedAtIso).getTime() + intent.totalSeconds * 1000;
}

/**
 * The deadline a resume must persist: the frozen remainder measured from `now`.
 *
 * Paused time is therefore never counted as focus, and the deadline moves with
 * each pause/resume instead of staying pinned to the session's first start.
 *
 * @param nowMs the resume moment
 * @param pausedRemainingSeconds the frozen countdown at pause
 */
export function computeResumeDeadlineIso(nowMs: number, pausedRemainingSeconds: number): string {
  const remaining = Math.max(0, Math.round(pausedRemainingSeconds));
  return new Date(nowMs + remaining * 1000).toISOString();
}

// ---------------------------------------------------------------------------
// Focus stats
// ---------------------------------------------------------------------------

export type FocusStats = {
  todayMinutes: number;
  todaySessions: number;
  weekMinutes: number;
  weekSessions: number;
  thirtyDayMinutes: number;
  thirtyDaySessions: number;
  bestDay: { dateKey: string; minutes: number } | null;
};

function isFocusSession(session: Pick<PomodoroSession, 'session_type'>): boolean {
  return session.session_type === 'focus';
}

/**
 * Derive `{ startedAtIso, endedAtIso }` for a focus block anchored to a
 * completion instant (manual block log or linked-action log, where no live
 * timer start timestamp exists).
 *
 * Focus stats, `focusMinutesToday`, range queries, and gamification bucket
 * `pomodoro_sessions` by the local calendar day of `started_at`. Blindly
 * subtracting `durationSeconds` from `anchor` crosses backward over local
 * midnight whenever `anchor` falls within `durationSeconds` after 00:00 local
 * (for example, logging a 25m manual block at 00:08 Asia/Manila puts
 * `started_at` at 23:43 yesterday, showing "0m logged today").
 *
 * When `anchor - durationSeconds` would land before `anchor`'s local day start,
 * clamp `started_at` to `dateKeyToLocalDate(toDateKey(anchor))` and set
 * `ended_at = started_at + durationSeconds` so the block stays on `anchor`'s
 * local calendar day while preserving the active-time contract
 * (`ended_at - started_at === duration_seconds`).
 */
export function resolveAnchoredFocusSessionWindow(
  anchor: Date,
  durationSeconds: number,
): { startedAtIso: string; endedAtIso: string } {
  const safeDurationSeconds = Math.max(0, Math.round(durationSeconds));
  const durationMs = safeDurationSeconds * 1000;
  const anchorMs = anchor.getTime();
  const localDayStartMs = dateKeyToLocalDate(toDateKey(anchor)).getTime();
  const rawStartMs = anchorMs - durationMs;
  if (rawStartMs < localDayStartMs) {
    return {
      startedAtIso: new Date(localDayStartMs).toISOString(),
      endedAtIso: new Date(localDayStartMs + durationMs).toISOString(),
    };
  }
  return {
    startedAtIso: new Date(rawStartMs).toISOString(),
    endedAtIso: new Date(anchorMs).toISOString(),
  };
}

/**
 * Sum completed focus minutes for one local calendar day (`YYYY-MM-DD`).
 * Buckets by the local calendar day of `started_at` (matching SQLite range
 * queries and `gamification.data.ts`) and skips non-focus or corrupt rows.
 */
export function computeFocusMinutesForDateKey(
  sessions: readonly Pick<PomodoroSession, 'session_type' | 'started_at' | 'duration_seconds'>[],
  dateKey: string,
): number {
  let seconds = 0;
  for (const s of sessions) {
    if (!isFocusSession(s)) continue;
    const parsed = new Date(s.started_at);
    if (Number.isNaN(parsed.getTime())) continue;
    if (toDateKey(parsed) === dateKey) {
      seconds += Math.max(0, s.duration_seconds);
    }
  }
  return Math.round(seconds / 60);
}

/**
 * Aggregate completed focus sessions into headline stats. Only rows with
 * `session_type === 'focus'` count toward minutes/sessions; breaks never do.
 * Day bucketing uses the local calendar via `timestampToLocalDateKey`.
 */
export function computeFocusStats(sessions: PomodoroSession[], today: Date): FocusStats {
  const perDay = new Map<string, { minutes: number; sessions: number }>();
  let todayMinutes = 0;
  let todaySessions = 0;

  const todayDateKey = timestampToLocalDateKey(today.toISOString());

  for (const s of sessions) {
    if (!isFocusSession(s)) continue;
    const dateKey = timestampToLocalDateKey(s.started_at);
    const minutes = Math.max(0, Math.round(s.duration_seconds / 60));
    const entry = perDay.get(dateKey) ?? { minutes: 0, sessions: 0 };
    entry.minutes += minutes;
    entry.sessions += 1;
    perDay.set(dateKey, entry);
    if (dateKey === todayDateKey) {
      todayMinutes += minutes;
      todaySessions += 1;
    }
  }

  const windowKeys = new Set<string>();
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(today);
    d.setDate(d.getDate() - offset);
    windowKeys.add(timestampToLocalDateKey(d.toISOString()));
  }
  let weekMinutes = 0;
  let weekSessions = 0;
  for (const key of windowKeys) {
    const entry = perDay.get(key);
    if (entry) {
      weekMinutes += entry.minutes;
      weekSessions += entry.sessions;
    }
  }

  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - 29);
  const cutoffKey = timestampToLocalDateKey(cutoff.toISOString());
  let thirtyDayMinutes = 0;
  let thirtyDaySessions = 0;
  let bestDay: FocusStats['bestDay'] = null;
  for (const [dateKey, entry] of perDay) {
    if (dateKey < cutoffKey) continue;
    thirtyDayMinutes += entry.minutes;
    thirtyDaySessions += entry.sessions;
    if (!bestDay || entry.minutes > bestDay.minutes) {
      bestDay = { dateKey, minutes: entry.minutes };
    }
  }

  return {
    todayMinutes,
    todaySessions,
    weekMinutes,
    weekSessions,
    thirtyDayMinutes,
    thirtyDaySessions,
    bestDay,
  };
}

/**
 * One sentence describing where the current or next session sits in the
 * Pomodoro cycle, returned only when the position changes what the user does
 * next. Returns null at a cycle start (nothing completed yet) and for a break
 * that begins a fresh cycle, so the surface never shows a decorative
 * placeholder row.
 */
export function describeCyclePosition(input: {
  mode: PomodoroMode;
  completedFocus: number;
  settings: PomodoroSettings;
}): string | null {
  const perCycle = input.settings.sessionsBeforeLongBreak;
  const completedInCycle = input.completedFocus % perCycle;
  if (input.mode === 'focus') {
    const sessionNumber = completedInCycle + 1;
    if (sessionNumber === 1) return null;
    if (sessionNumber === perCycle) return 'Long break after this one';
    return `Session ${sessionNumber} of ${perCycle}`;
  }
  // A break always leads back to focus; the position only matters once the
  // cycle has started (a long break just reset it).
  if (completedInCycle === 0) return null;
  return `Session ${completedInCycle + 1} of ${perCycle} next`;
}

export type FocusTarget = { id: string; title: string } | null;

/** V2 has no automatic deadline. A null resume anchor means paused, even at 0ms. */
export type StudioFocusSession = {
  id: string;
  target: FocusTarget;
  durationMin: number;
  startedAtMs: number;
  accumulatedMs: number;
  resumedAtMs: number | null;
  /**
   * Active time the open app also measured on a clock nobody can set. It misses
   * time spent closed or asleep, so it only ever proves a minimum.
   */
  observedMs?: number;
};

/** The last instant a JavaScript Date can hold. */
const MAX_DATE_MS = 8.64e15;
const isDateMs = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= MAX_DATE_MS;

/**
 * Shape only. A stamp that disagrees with the device clock is a wrong clock, not
 * a malformed session: `reanchorStudioFocus` settles it.
 */
export function isStudioFocusSession(value: unknown): value is StudioFocusSession {
  if (!value || typeof value !== 'object') return false;
  const { id, target, durationMin, startedAtMs, accumulatedMs, resumedAtMs, observedMs } =
    value as StudioFocusSession;
  return (
    typeof id === 'string' &&
    /^pom_\d+_[a-z0-9]{8}$/.test(id) &&
    (target === null ||
      (typeof target?.id === 'string' &&
        !!target.id.trim() &&
        typeof target.title === 'string' &&
        !!target.title.trim())) &&
    boundedInteger(durationMin, 0, 1, 120) > 0 &&
    isDateMs(startedAtMs) &&
    Number.isSafeInteger(accumulatedMs) &&
    accumulatedMs >= 0 &&
    accumulatedMs < startedAtMs &&
    (resumedAtMs === null || isDateMs(resumedAtMs)) &&
    (observedMs === undefined || (Number.isSafeInteger(observedMs) && observedMs >= 0))
  );
}

export function studioFocusElapsedMs(session: StudioFocusSession, nowMs: number): number {
  return session.accumulatedMs + Math.max(0, nowMs - (session.resumedAtMs ?? nowMs));
}

export function toggleStudioFocus(session: StudioFocusSession, nowMs: number): StudioFocusSession {
  return {
    ...session,
    accumulatedMs: studioFocusElapsedMs(session, nowMs),
    resumedAtMs: session.resumedAtMs === null ? nowMs : null,
  };
}

/** Timer jitter, not a corrected clock. */
const CLOCK_JITTER_MS = 1000;

/**
 * Settle a session against a device clock that was corrected backwards. Keeps
 * the active time that can be shown to be real, never more, and never leaves a
 * start or resume stamp in the future. Returns the same object when nothing is
 * wrong. `lastSeenMs` is the latest clock reading while this session was open.
 */
export function reanchorStudioFocus(
  session: StudioFocusSession,
  nowMs: number,
  lastSeenMs: number = nowMs,
): StudioFocusSession {
  const { startedAtMs, resumedAtMs, observedMs = 0 } = session;
  const elapsedMs = studioFocusElapsedMs(session, nowMs);
  const resumeIsAhead = resumedAtMs !== null && resumedAtMs > nowMs;
  // A resume stamp from a fast clock was compared with readings of that same
  // clock, so the time between them, already shown to the user, is real.
  let activeMs = resumeIsAhead
    ? studioFocusElapsedMs(session, Math.max(nowMs, lastSeenMs))
    : elapsedMs;
  // More progress than the time since the start: part was counted on a fast clock.
  if (startedAtMs <= nowMs) activeMs = Math.min(activeMs, nowMs - startedAtMs);
  if (observedMs - activeMs > CLOCK_JITTER_MS) activeMs = observedMs;

  const anchoredStartMs = Math.min(startedAtMs, nowMs - activeMs);
  if (activeMs === elapsedMs && anchoredStartMs === startedAtMs && !resumeIsAhead) return session;
  return {
    ...session,
    startedAtMs: anchoredStartMs,
    accumulatedMs: activeMs,
    resumedAtMs: resumedAtMs === null ? null : nowMs,
  };
}

/**
 * Half an hour past the planned end. An ordinary overshoot, finishing a thought,
 * lasts minutes, and the default long break is 15; past 30 a forgotten timer is
 * likely enough to offer the planned length too. It is only an offer: Finish
 * still logs all of it.
 */
export const LONG_OVERTIME_MIN = 30;

export function isLongFocusOvertime(elapsedSec: number, durationMin: number): boolean {
  return elapsedSec >= (durationMin + LONG_OVERTIME_MIN) * 60;
}

export type StudioFocusLog =
  /** `plannedOnly` leaves overtime out. The stored session keeps it until the log commits. */
  | { kind: 'finish'; session: StudioFocusSession; plannedOnly?: boolean }
  | { kind: 'manual'; id: string; durationMin: number; target: FocusTarget; anchorMs: number };

/** Finish freezes active time at the press, before any asynchronous write or retry. */
export function planStudioFocusLog(input: StudioFocusLog): CompletedFocusLogPlan {
  if (input.kind === 'manual') {
    const durationSeconds = input.durationMin * 60;
    return {
      durationSeconds,
      ...resolveAnchoredFocusSessionWindow(new Date(input.anchorMs), durationSeconds),
    };
  }
  const { startedAtMs, accumulatedMs, resumedAtMs, durationMin } = input.session;
  if (resumedAtMs !== null) throw new Error('Freeze the timer before logging.');
  const activeSeconds = Math.max(60, Math.floor(accumulatedMs / 1000));
  const durationSeconds = input.plannedOnly
    ? Math.min(activeSeconds, durationMin * 60)
    : activeSeconds;
  return {
    durationSeconds,
    startedAtIso: new Date(startedAtMs).toISOString(),
    endedAtIso: new Date(startedAtMs + durationSeconds * 1000).toISOString(),
  };
}

/** A logged amount in whole minutes, rounded as history rounds it: 25m, 2h, 15h 30m. */
export function formatFocusAmount(totalSec: number): string {
  const minutes = Math.max(1, Math.round(totalSec / 60));
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}m`;
  return minutes % 60 === 0 ? `${hours}h` : `${hours}h ${minutes % 60}m`;
}

/** mm:ss, or h:mm:ss once minutes stop fitting two digits. */
export function formatFocusClock(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return minutes < 100
    ? `${pad(minutes)}:${pad(totalSec % 60)}`
    : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(totalSec % 60)}`;
}
