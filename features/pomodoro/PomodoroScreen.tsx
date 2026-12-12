import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { acquireFocusWakeLock, playFocusCompletionChime } from '@/lib/focusAudio';
import { Screen } from '@/core/ui/Screen';
import { Card } from '@/core/ui/Card';
import { Button } from '@/core/ui/Button';
import { FeatureStatCard } from '@/core/ui/FeatureStatCard';
import { PageHeader } from '@/core/ui/PageHeader';
import { SegmentedControl } from '@/core/ui/SegmentedControl';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { ProgressRing } from '@/core/ui/ProgressRing';
import { ModuleArt } from '@/core/ui/artwork';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { useActiveSessions } from '@/core/providers/activeSessionContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { typography } from '@/core/theme/designTokens';
import {
  MODULE_TILES,
  POMODORO_SECTION_KEY,
  SECTION_COLORS,
  SECTION_HUES,
} from '@/constants/sectionColors';
import { useGamification } from '@/features/gamification/gamificationContext';
import {
  listPomodoroSessionsForDateRange,
  recordCompletedPomodoroSession,
  getPomodoroSettings,
  savePomodoroSettings,
  getPomodoroActiveTimer,
  savePomodoroActiveTimer,
  clearPomodoroActiveTimer,
  consumeRecoveredFocusCycleCount,
  hasPomodoroSessionStartedAt,
  enqueuePendingPomodoroLog,
  retryPendingPomodoroLogs,
  type PomodoroSessionMetaInput,
} from '@/features/pomodoro/pomodoro.data';
import { listTodos } from '@/features/todos/todos.data';
import { listHabits } from '@/features/habits/habits.data';
import type { Habit, Todo } from '@/core/db/types';
import {
  clearActivePresetId,
  getPomodoroPresetsState,
  setActivePresetId,
} from './pomodoro.presets.store';
import type { SessionAssociation } from './pomodoro.sessionMeta';
import { toDateKey } from '@/lib/time';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import type { PomodoroSession } from './types';
import { cancelScheduledNotification, scheduleTimerEndNotification } from '@/lib/notifications';
import {
  buildPomodoroHeatmapDays,
  applySettingsToTimerState,
  computeFocusStats,
  computePomodoroStreakFromHeatmapDays,
  describeCyclePosition,
  DEFAULT_SETTINGS,
  BUILT_IN_PRESETS,
  findPresetById,
  getModeDuration,
  getModeLabel,
  getNextMode,
  matchPresetBySettings,
  planActiveTimerReconcile,
  planSessionCompletion,
  computeResumeDeadlineIso,
  resolveRunningDeadlineMs,
  resolveActivePreset,
  shouldRestoreGoverningPreset,
  timerEndNotificationCopy,
  type CompletedFocusLogPlan,
  type PomodoroMode,
  type PomodoroPreset,
  type PomodoroSettings,
} from './pomodoro.domain';
import {
  isSessionActive,
  mayMutateConfiguration,
  mayOfferConfiguration,
  planTimerStartup,
  resolvePhaseAnnouncement,
  resolvePhaseHeadline,
  resolveTimerStatus,
  runTimerStartup,
  type RenderedTimerState,
  type TimerStartupOutcome,
} from './pomodoro.startup';
import { GitHubHeatmap } from '@/features/shared/GitHubHeatmap';
import { GardenGrid } from './GardenGrid';
import { BackgroundWarning } from './BackgroundWarning';
import { PomodoroSettingsInline } from './PomodoroSettingsInline';
import { PomodoroPresetSelector } from './PomodoroPresetSelector';
import { TodoAssociationPicker, type HabitAssociation } from './TodoAssociationPicker';
import { SessionNotePrompt } from './SessionNotePrompt';
import { RecentSessionsList } from './RecentSessionsList';
import { PomodoroPresetManagerModal } from './PomodoroPresetManager';
import { SessionMetaEditModal } from './SessionMetaEditModal';
import {
  usePomodoroCommandBridge,
  type PomodoroCommandStartResult,
} from './pomodoroCommandBridgeContext';

const COLOR = SECTION_COLORS[POMODORO_SECTION_KEY];
/** Section solid: the face of the screen's one Grape primary (v2 C5). */
const SOLID = SECTION_HUES[POMODORO_SECTION_KEY].solid;

/** Staged sapling sizes (v2 §7 Focus): discrete growth at 25/50/75/100%. */
const SAPLING_SIZES = [32, 42, 52, 62] as const;

/** Accessible name of the timer region; stable across all six timer states. */
const TIMER_REGION_LABEL = 'Focus timer';

type TimerNotice = { title: string; body: string };

export function PomodoroScreen({ isActive }: { isActive: boolean }) {
  const { tokens, sectionAccents } = useAppTheme();
  const { registerFocusToggleHandler } = useActiveSessions();
  const { register: registerCommandTimer } = usePomodoroCommandBridge();
  const { claimAction, recordAction } = useGamification();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const dayGeneration = useDayRolloverGeneration();
  const { begin: beginRefresh } = useGuardedAsyncRefresh();
  const textColor = sectionAccents[POMODORO_SECTION_KEY].text;
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_SETTINGS);
  const [currentMode, setCurrentMode] = useState<PomodoroMode>('focus');
  const [completedFocus, setCompletedFocus] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState(DEFAULT_SETTINGS.focusMinutes * 60);
  const [remaining, setRemaining] = useState(DEFAULT_SETTINGS.focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  /**
   * Rendered mirror of `startInFlightRef`: a start has been accepted and its
   * end-notification scheduling is still pending. Starting is a real session,
   * so configuration is withdrawn and a second start conflicts from the very
   * first render after the press — not from the await onward.
   */
  const [isStarting, setIsStarting] = useState(false);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [sessions, setSessions] = useState<PomodoroSession[]>([]);
  const [showWarning, setShowWarning] = useState(false);
  const [presets, setPresets] = useState<PomodoroPreset[]>(BUILT_IN_PRESETS);
  const [storedActivePresetId, setStoredActivePresetIdState] = useState<string | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [todosLoading, setTodosLoading] = useState(false);
  const [pendingAssociation, setPendingAssociation] = useState<SessionAssociation | null>(null);
  const [pendingHabit, setPendingHabit] = useState<HabitAssociation | null>(null);
  const pendingHabitRef = useRef<HabitAssociation | null>(null);
  useEffect(() => {
    pendingHabitRef.current = pendingHabit;
  }, [pendingHabit]);
  const [notePromptSessionId, setNotePromptSessionId] = useState<string | null>(null);
  /** Presentational snapshot of the focus session that just completed naturally. */
  const [completionSummary, setCompletionSummary] = useState<{
    minutes: number;
    startedAtIso: string;
    linkedTodoTitle: string | null;
  } | null>(null);
  const [showLinkTodo, setShowLinkTodo] = useState(false);
  const [presetManagerVisible, setPresetManagerVisible] = useState(false);
  const [metaEditSession, setMetaEditSession] = useState<PomodoroSession | null>(null);
  const [interruptedNotice, setInterruptedNotice] = useState<TimerNotice | null>(null);
  /** A completed session recovered from a durable intent after a reload. */
  const [recoveredNotice, setRecoveredNotice] = useState<TimerNotice | null>(null);
  const [logSaveFailed, setLogSaveFailed] = useState(false);
  /** Native end-notification scheduling failed. Web null is not a failure. */
  const [notificationScheduleFailed, setNotificationScheduleFailed] = useState(false);
  /** Startup was rejected: the timer never started and nothing was recorded. */
  const [startFailedNotice, setStartFailedNotice] = useState(false);
  /**
   * A preset selection did not reach SQLite, so the timer was reconciled back
   * to the stored durations instead of showing a selection the database never
   * accepted. `null` when the surface has nothing to say.
   */
  const [presetApplyError, setPresetApplyError] = useState<string | null>(null);
  /** Secondary disclosure for history, garden, heatmap, and detailed stats. */
  const [showHistory, setShowHistory] = useState(false);
  /** Polite status line: updated on phase changes only, never per second. */
  const [phaseAnnouncement, setPhaseAnnouncement] = useState<string | null>(null);
  const notificationIdRef = useRef<string | null>(null);
  const lastTickTime = useRef<number | null>(null);
  /** Wall-clock deadline (ms) for active countdown resync (RA-FOC-03). */
  const runningDeadlineMsRef = useRef<number | null>(null);
  /** In-flight guard preventing duplicate notifications on rapid resume taps (RA-FOC-02). */
  const resumeInFlightRef = useRef(false);
  /**
   * Synchronous "a start is in flight" claim. `start()` sets it before its
   * first await so every callback racing the startup reads an active session.
   */
  const startInFlightRef = useRef(false);
  /** Mirror of `remaining` so the interval does pure math outside setState. */
  const remainingRef = useRef(DEFAULT_SETTINGS.focusMinutes * 60);
  /** Exactly-once guard for the completion side effects. */
  const completionDoneRef = useRef(false);
  /** Cancellable handle for the preset-driven auto-start timeout. */
  const autoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconciledRef = useRef(false);

  const currentModeRef = useRef<PomodoroMode>('focus');
  const completedFocusRef = useRef(0);
  const settingsRef = useRef<PomodoroSettings>(DEFAULT_SETTINGS);
  const totalSecondsRef = useRef(DEFAULT_SETTINGS.focusMinutes * 60);
  const startedAtRef = useRef<Date | null>(null);
  const activePresetRef = useRef<PomodoroPreset>(BUILT_IN_PRESETS[0]);
  const pendingAssociationRef = useRef<SessionAssociation | null>(null);
  /**
   * Live in-flight flag for async callbacks: a closure `isRunning` goes stale
   * across an await, and a preset or settings write resolved mid-start must
   * never rewrite the clock of the session that just began. It is the union
   * authority (`starting || running || paused`) written wherever the phase
   * changes; every configuration guard reads it through
   * `mayMutateConfiguration` so the invariant has exactly one definition.
   */
  const sessionActiveRef = useRef(false);
  const startRef = useRef<((minutes?: number) => Promise<PomodoroCommandStartResult>) | null>(null);

  /**
   * Synchronous claims read by every guard. Both are refs, so a stale render,
   * a queued press, or a keyboard event cannot observe an idle timer while a
   * session is actually claimed.
   */
  const sessionClaims = useCallback(
    () => ({ starting: startInFlightRef.current, active: sessionActiveRef.current }),
    [],
  );
  /** Rendered phase booleans used for copy; always fresh in the render closure. */
  const renderedPhase: RenderedTimerState = { isStarting, isRunning, isPaused };

  useEffect(() => {
    currentModeRef.current = currentMode;
    completedFocusRef.current = completedFocus;
    settingsRef.current = settings;
    totalSecondsRef.current = totalSeconds;
    startedAtRef.current = startedAt;
    pendingAssociationRef.current = pendingAssociation;
    // Repair the union authority from the rendered phase. The synchronous
    // write sites (start claim, natural completion, confirmed End) already own
    // the truth; this only keeps a session that outlived a state update from
    // being read back as idle.
    if (!startInFlightRef.current && (isRunning || isPaused)) sessionActiveRef.current = true;
  });

  const clearAutoStartTimer = useCallback(() => {
    if (autoStartTimerRef.current !== null) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
  }, []);

  const applyRemaining = useCallback((value: number) => {
    remainingRef.current = value;
    setRemaining(value);
  }, []);

  const loadSettings = useCallback(
    async (isCurrent?: () => boolean) => {
      const current = isCurrent ?? beginRefresh();
      const nextSettings = await getPomodoroSettings();
      if (!current()) return;
      // Read the live timer state through refs: this loader is recreated
      // rarely, and a session started during the read must keep its clock.
      const sessionActive = sessionActiveRef.current;
      const nextTimer = applySettingsToTimerState(nextSettings, {
        currentMode: currentModeRef.current,
        isRunning: sessionActive,
        isPaused: sessionActive,
        totalSeconds: totalSecondsRef.current,
        remaining: remainingRef.current,
      });
      setSettings(nextTimer.settings);
      if (!sessionActive) {
        setTotalSeconds(nextTimer.totalSeconds);
        applyRemaining(nextTimer.remaining);
        totalSecondsRef.current = nextTimer.totalSeconds;
      }
    },
    [applyRemaining, beginRefresh],
  );

  const loadHistory = useCallback(
    async (isCurrent?: () => boolean) => {
      const current = isCurrent ?? beginRefresh();
      const start364 = new Date();
      start364.setDate(start364.getDate() - 363);
      const startKey = toDateKey(start364);
      const endKey = toDateKey(new Date());
      const rows = await listPomodoroSessionsForDateRange(startKey, endKey);
      if (!current()) return;
      // Break rows never reach the focus surfaces (count card, garden, heatmap).
      const focusOnly = rows.filter((row) => row.session_type === 'focus');
      setSessions(focusOnly);
    },
    [beginRefresh],
  );

  const loadPresets = useCallback(async () => {
    const state = await getPomodoroPresetsState();
    setPresets(state.presets);
    setStoredActivePresetIdState(state.activePresetId);
  }, []);

  const loadTodos = useCallback(async () => {
    setTodosLoading(true);
    try {
      const [todoRows, habitRows] = await Promise.all([listTodos(), listHabits()]);
      setTodos(todoRows);
      setHabits(habitRows);
    } catch {
      setTodos([]);
      setHabits([]);
    } finally {
      setTodosLoading(false);
    }
  }, []);

  const retryPendingLogs = useCallback(
    async (isCurrent?: () => boolean) => {
      try {
        const result = await retryPendingPomodoroLogs();
        if (result.finalFailures.length > 0) {
          setLogSaveFailed(true);
        }
        if (result.succeeded > 0) {
          void loadHistory(isCurrent);
        }
      } catch {
        // Recovery is best-effort; the queue stays durable for the next retry.
      }
    },
    [loadHistory],
  );

  const refresh = useCallback(async () => {
    // One refresh generation owns every concurrent sub-read: per-loader
    // begin() calls would invalidate each other and discard this unit's
    // own in-flight results (the J1 step-8 focus-history regression).
    const isCurrent = beginRefresh();
    await Promise.all([
      loadHistory(isCurrent),
      loadSettings(isCurrent),
      loadPresets(),
      retryPendingLogs(isCurrent),
    ]);
  }, [beginRefresh, loadHistory, loadPresets, loadSettings, retryPendingLogs]);

  useActiveForegroundRefresh(isActive, refresh, dayGeneration);

  /**
   * Shared persistence, reward-claim, note-prompt, and pending-queue fallback
   * for completed Focus sessions (both live completion and mount recovery).
   */
  const persistCompletedFocusSession = useCallback(
    async (input: {
      startedAtIso: string;
      endedAtIso: string;
      durationSeconds: number;
      meta?: PomodoroSessionMetaInput;
    }) => {
      const releaseRewardClaim = claimAction('focus');
      try {
        const result = await recordCompletedPomodoroSession({
          startedAtIso: input.startedAtIso,
          endedAtIso: input.endedAtIso,
          durationSeconds: input.durationSeconds,
          type: 'focus',
          meta: input.meta,
        });
        if (result.inserted) {
          // Confirmed success only: consume the armed association so it can
          // never mis-attach to a later session, then prompt for a note.
          setPendingAssociation(null);
          setPendingHabit(null);
          setNotePromptSessionId(result.id);
          recordAction('focus', result.id);
        }
      } catch (err) {
        console.error('[PomodoroScreen] logPomodoroSession failed', err);
        // Keep the completed focus durably; retried on next foreground/mount
        // and surfaced as a notice if every retry fails.
        await enqueuePendingPomodoroLog({
          startedAtIso: input.startedAtIso,
          endedAtIso: input.endedAtIso,
          durationSeconds: input.durationSeconds,
          type: 'focus',
          meta: input.meta ?? null,
        }).catch(() => undefined);
        setLogSaveFailed(true);
      } finally {
        releaseRewardClaim();
      }
      void loadHistory();
    },
    [claimAction, loadHistory, recordAction],
  );

  /**
   * Crash/reload reconciliation (runs once per mount): decide what happened
   * to the durably-intended session, cancel the orphan OS notification, and
   * restore the cycle position. Never blocks the screen on failure.
   */
  useEffect(() => {
    void (async () => {
      if (reconciledRef.current) return;
      reconciledRef.current = true;
      try {
        const intent = await getPomodoroActiveTimer();
        if (!intent) {
          const recoveredCycle = consumeRecoveredFocusCycleCount();
          if (recoveredCycle !== null) {
            setCompletedFocus(recoveredCycle);
            completedFocusRef.current = recoveredCycle;
          }
          return;
        }
        const hasRow = await hasPomodoroSessionStartedAt(intent.startedAtIso);
        const nowMs = Date.now();

        const restoreAssociationsFromIntent = () => {
          const restoredTodo =
            intent.linkedTodoId && intent.linkedTodoTitle
              ? { todoId: intent.linkedTodoId, todoTitle: intent.linkedTodoTitle }
              : null;
          pendingAssociationRef.current = restoredTodo;
          setPendingAssociation(restoredTodo);
          const restoredHabit =
            intent.linkedHabitId && intent.linkedHabitName
              ? { habitId: intent.linkedHabitId, habitName: intent.linkedHabitName }
              : null;
          pendingHabitRef.current = restoredHabit;
          setPendingHabit(restoredHabit);
        };

        // Option A (RA-FOC-01): restore paused session paused, and restore a
        // running session whose deadline is still in the future from wall-clock time.
        if (!hasRow && (intent.state === 'paused' || intent.pausedRemainingSeconds != null)) {
          restoreAssociationsFromIntent();
          const pausedRem = Math.min(
            intent.totalSeconds,
            Math.max(1, intent.pausedRemainingSeconds ?? intent.totalSeconds),
          );
          setCurrentMode(intent.mode);
          currentModeRef.current = intent.mode;
          setTotalSeconds(intent.totalSeconds);
          totalSecondsRef.current = intent.totalSeconds;
          applyRemaining(pausedRem);
          const restoredStart = new Date(intent.startedAtIso);
          setStartedAt(restoredStart);
          startedAtRef.current = restoredStart;
          completedFocusRef.current = intent.completedFocus;
          setCompletedFocus(intent.completedFocus);
          runningDeadlineMsRef.current = null;
          setIsRunning(false);
          setIsPaused(true);
          sessionActiveRef.current = true;
          return;
        }

        const deadlineMs = resolveRunningDeadlineMs(intent);
        if (!hasRow && Number.isFinite(deadlineMs) && nowMs < deadlineMs) {
          restoreAssociationsFromIntent();
          const rem = Math.min(
            intent.totalSeconds,
            Math.max(1, Math.ceil((deadlineMs - nowMs) / 1000)),
          );
          setCurrentMode(intent.mode);
          currentModeRef.current = intent.mode;
          setTotalSeconds(intent.totalSeconds);
          totalSecondsRef.current = intent.totalSeconds;
          applyRemaining(rem);
          const restoredStart = new Date(intent.startedAtIso);
          setStartedAt(restoredStart);
          startedAtRef.current = restoredStart;
          completedFocusRef.current = intent.completedFocus;
          setCompletedFocus(intent.completedFocus);
          notificationIdRef.current = intent.notificationId;
          runningDeadlineMsRef.current = deadlineMs;
          lastTickTime.current = nowMs;
          completionDoneRef.current = false;
          setIsRunning(true);
          setIsPaused(false);
          sessionActiveRef.current = true;
          return;
        }

        const plan = planActiveTimerReconcile(intent, hasRow, nowMs);
        // The OS notification survives JS death on native; cancel it in every
        // outcome now that the session's fate is decided.
        await cancelScheduledNotification(plan.notificationId);

        if (plan.kind === 'already-logged') {
          completedFocusRef.current = intent.completedFocus;
          setCompletedFocus(intent.completedFocus);
        } else if (plan.kind === 'complete-unlogged') {
          // The countdown finished while the app was dead — honor the focus.
          // Active-time semantics: `ended_at` is `started_at + totalSeconds`
          // so `ended_at - started_at === duration_seconds` matches
          // `reconcilePomodoroActiveTimerAtBoot` and restore validators.
          const endedAtIso = new Date(
            Date.parse(intent.startedAtIso) + intent.totalSeconds * 1000,
          ).toISOString();
          const hasMeta =
            intent.linkedTodoId ||
            intent.linkedTodoTitle ||
            intent.linkedHabitId ||
            intent.linkedHabitName;
          const meta: PomodoroSessionMetaInput | undefined = hasMeta
            ? {
                linkedTodoId: intent.linkedTodoId ?? null,
                linkedTodoTitle: intent.linkedTodoTitle ?? null,
                linkedHabitId: intent.linkedHabitId ?? null,
                linkedHabitName: intent.linkedHabitName ?? null,
              }
            : undefined;
          setRecoveredNotice({
            title: 'Session recovered',
            body: 'Your focus session finished while the app was closed, so it has been logged for you.',
          });
          await persistCompletedFocusSession({
            startedAtIso: intent.startedAtIso,
            endedAtIso,
            durationSeconds: intent.totalSeconds,
            meta,
          });
          const nextCompleted = intent.completedFocus + 1;
          completedFocusRef.current = nextCompleted;
          setCompletedFocus(nextCompleted);
        } else {
          const label = getModeLabel(intent.mode).toLowerCase();
          setInterruptedNotice({
            title: 'Previous session interrupted',
            body: `Your ${label} didn't finish before the app closed. Interrupted sessions are never logged.`,
          });
          completedFocusRef.current = intent.completedFocus;
          setCompletedFocus(intent.completedFocus);
        }
        await clearPomodoroActiveTimer().catch(() => undefined);
      } catch {
        // Best-effort reconciliation; the intent stays durable for next mount.
      }
    })();
  }, [applyRemaining, persistCompletedFocusSession]);

  useEffect(() => {
    if (!isRunning) return;

    const handleVisibilityChange = () => {
      if (document.hidden && isRunning) {
        setShowWarning(true);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }
  }, [isRunning]);

  const applyCompletedFocusLog = useCallback(
    async (log: CompletedFocusLogPlan) => {
      const assoc = pendingAssociationRef.current;
      const habitAssoc = pendingHabitRef.current;
      const meta =
        assoc || habitAssoc
          ? {
              linkedTodoId: assoc?.todoId ?? null,
              linkedTodoTitle: assoc?.todoTitle ?? null,
              linkedHabitId: habitAssoc?.habitId ?? null,
              linkedHabitName: habitAssoc?.habitName ?? null,
            }
          : undefined;
      await persistCompletedFocusSession({
        startedAtIso: log.startedAtIso,
        endedAtIso: log.endedAtIso,
        durationSeconds: log.durationSeconds,
        meta,
      });
    },
    [persistCompletedFocusSession],
  );

  const runCompletionEffects = useCallback(() => {
    // Ref-guarded exactly-once: a replayed interval callback can never
    // double-log a session or double-schedule the auto-start.
    if (completionDoneRef.current) return;
    completionDoneRef.current = true;
    clearAutoStartTimer();

    const plan = planSessionCompletion({
      mode: currentModeRef.current,
      startedAtIso: startedAtRef.current ? startedAtRef.current.toISOString() : null,
      totalSeconds: totalSecondsRef.current,
      completedFocus: completedFocusRef.current,
      settings: settingsRef.current,
      preset: activePresetRef.current,
    });

    void clearPomodoroActiveTimer().catch(() => undefined);

    setCompletedFocus(plan.nextCompletedFocus);
    completedFocusRef.current = plan.nextCompletedFocus;

    setCurrentMode(plan.nextMode);
    currentModeRef.current = plan.nextMode;
    setTotalSeconds(plan.nextDurationSeconds);
    totalSecondsRef.current = plan.nextDurationSeconds;
    applyRemaining(plan.nextDurationSeconds);
    setStartedAt(null);
    startedAtRef.current = null;
    setShowWarning(false);

    if (plan.log) {
      void applyCompletedFocusLog(plan.log);
      // Presentational only: the log above already recorded the session
      // exactly once; this snapshot just feeds the completion summary UI.
      setCompletionSummary({
        minutes: Math.round(plan.log.durationSeconds / 60),
        startedAtIso: plan.log.startedAtIso,
        linkedTodoTitle: pendingAssociationRef.current?.todoTitle ?? null,
      });
      setPhaseAnnouncement('Focus session complete');
    } else {
      // Breaks are never logged; the acknowledgement names the break only.
      setPhaseAnnouncement('Break complete');
    }

    // Preset-driven auto-start: begin the suggested next mode after a short
    // beat so the completion state is briefly visible. Held in a cancellable
    // ref cleared by start/reset/pill presses/unmount.
    if (plan.autoStartNext) {
      autoStartTimerRef.current = setTimeout(() => {
        autoStartTimerRef.current = null;
        void startRef.current?.();
      }, 800);
    }
  }, [applyCompletedFocusLog, applyRemaining, clearAutoStartTimer]);

  useEffect(() => {
    if (!isRunning) return;

    // Acquire Web Screen Wake Lock while actively running (RA-FOC-04).
    let releaseWakeLock: (() => void) | null = null;
    let cancelled = false;
    void acquireFocusWakeLock().then((release) => {
      if (cancelled) release();
      else releaseWakeLock = release;
    });

    const syncFromWallClock = () => {
      const deadlineMs = runningDeadlineMsRef.current;
      if (deadlineMs == null) return;
      const now = Date.now();
      lastTickTime.current = now;
      // Guard backwards clock jump by clamping to totalSeconds (RA-FOC-03).
      const nextRemaining = Math.min(
        totalSecondsRef.current,
        Math.max(0, Math.ceil((deadlineMs - now) / 1000)),
      );
      if (nextRemaining > 0) {
        if (nextRemaining !== remainingRef.current) {
          remainingRef.current = nextRemaining;
          setRemaining(nextRemaining);
        }
        return;
      }

      runningDeadlineMsRef.current = null;
      lastTickTime.current = null;
      remainingRef.current = 0;
      setRemaining(0);
      setIsRunning(false);
      setIsPaused(false);
      // Drop the in-flight claim before completion side effects. A confirm
      // opened against this session must not discard whatever starts next.
      sessionActiveRef.current = false;
      void cancelScheduledNotification(notificationIdRef.current);
      notificationIdRef.current = null;
      playFocusCompletionChime();
      runCompletionEffects();
    };

    const timer = setInterval(syncFromWallClock, 500);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') syncFromWallClock();
    });
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncFromWallClock();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      cancelled = true;
      releaseWakeLock?.();
      clearInterval(timer);
      appStateSub.remove();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [isRunning, runCompletionEffects]);

  // A pending auto-start must not fire after the screen goes away.
  useEffect(() => () => clearAutoStartTimer(), [clearAutoStartTimer]);

  const handleSaveSettings = async (newSettings: PomodoroSettings) => {
    await savePomodoroSettings(newSettings);
    setSettings(newSettings);
    setCompletionSummary(null);
    // Manual edits detach the stored preset selection so the chip highlight
    // follows the actual durations instead of a stale selection.
    setStoredActivePresetIdState(null);
    void clearActivePresetId().catch(() => undefined);
    // Re-read the live claims AFTER the durable write: a session accepted while
    // this save was in flight must keep its clock, and the pre-await closure
    // would have missed it. Duration editing is unreachable while a session is
    // in flight; even if reached here, saved defaults never move or abandon
    // that session — they apply to the next idle timer.
    if (isSessionActive(sessionClaims())) return;
    const duration = getModeDuration(currentMode, newSettings);
    setTotalSeconds(duration);
    totalSecondsRef.current = duration;
    applyRemaining(duration);
    lastTickTime.current = null;
    setShowSettings(false);
  };

  const start = useCallback(
    async (requestedDurationMinutes?: number): Promise<PomodoroCommandStartResult> => {
      // Read the live session claims, never the render closure: a queued second
      // press, a command request, or an automated action arriving while a start
      // is in flight must conflict instead of claiming a second session.
      if (!mayMutateConfiguration(sessionClaims())) {
        return {
          outcome: 'conflict',
          message: 'A focus session is already running or paused.',
        };
      }

      // Claim the clock before the first await. This claim is the authority for
      // the whole startup: every configuration callback, the command bridge,
      // and a repeated press read it, and `isStarting` withdraws the
      // configuration surfaces on the very next render.
      startInFlightRef.current = true;
      sessionActiveRef.current = true;
      setIsStarting(true);
      clearAutoStartTimer();
      // Duration editing is an idle surface: close the inline editor
      // synchronously so it can neither stay visible nor save mid-startup.
      setShowSettings(false);
      try {
        // Read the live configuration through refs: a preset or settings write
        // that resolved while this press was in flight must still be the
        // configuration the new session starts from.
        const plan = planTimerStartup(
          { requestedDurationMinutes },
          {
            mode: currentModeRef.current,
            settings: settingsRef.current,
            completedFocus: completedFocusRef.current,
          },
          new Date(),
        );
        // Commit the clock from the plan, not from state, so the displayed
        // duration, the notification, and the durable snapshot agree from the
        // first startup render onward.
        setCurrentMode(plan.mode);
        currentModeRef.current = plan.mode;
        setStartedAt(plan.startedAt);
        startedAtRef.current = plan.startedAt;
        applyRemaining(plan.durationSeconds);
        setTotalSeconds(plan.durationSeconds);
        totalSecondsRef.current = plan.durationSeconds;
        setCompletionSummary(null);
        setInterruptedNotice(null);
        setRecoveredNotice(null);
        setNotificationScheduleFailed(false);
        setShowHistory(false);
        setPhaseAnnouncement(
          resolvePhaseAnnouncement(
            { isStarting: true, isRunning: false, isPaused: false },
            plan.mode,
            plan.durationSeconds,
          ),
        );

        const outcome: TimerStartupOutcome = await runTimerStartup(
          plan,
          {
            scheduleTimerEndNotification,
            platform: Platform.OS === 'web' ? 'web' : 'native',
            cancelScheduledNotification,
          },
          {
            cancelPreviousNotification: () => {
              void cancelScheduledNotification(notificationIdRef.current);
              notificationIdRef.current = null;
            },
            commit: ({ notificationId }) => {
              notificationIdRef.current = notificationId;
              // The wall-clock deadline starts here, never at claim time: no
              // time may elapse while scheduling is still pending.
              const commitNow = Date.now();
              lastTickTime.current = commitNow;
              const deadlineMs = commitNow + plan.durationSeconds * 1000;
              runningDeadlineMsRef.current = deadlineMs;
              completionDoneRef.current = false;
              setIsRunning(true);
              setIsPaused(false);
              sessionActiveRef.current = true;
              setPhaseAnnouncement(plan.announcement);
              // Durable intent: a crash/reload mid-session is reconciled at boot
              // (Option A) instead of vanishing behind an orphan notification.
              void savePomodoroActiveTimer({
                ...plan.intent,
                notificationId,
                state: 'running',
                runningDeadlineIso: new Date(deadlineMs).toISOString(),
                linkedTodoId: pendingAssociationRef.current?.todoId ?? null,
                linkedTodoTitle: pendingAssociationRef.current?.todoTitle ?? null,
                linkedHabitId: pendingHabitRef.current?.habitId ?? null,
                linkedHabitName: pendingHabitRef.current?.habitName ?? null,
              }).catch(() => undefined);
            },
            reportScheduleWarning: () => setNotificationScheduleFailed(true),
            recover: () => {
              // A rejected startup leaves no session, no durable intent, no
              // orphan notification, and an idle, startable clock.
              setStartFailedNotice(true);
              setPhaseAnnouncement('Timer did not start');
              notificationIdRef.current = null;
              lastTickTime.current = null;
              completionDoneRef.current = false;
              setIsRunning(false);
              setIsPaused(false);
              // `AUD-SH11-A`: the ACTIVE claim is part of the lifecycle authority,
              // not only its rendered mirror. Leaving it set made a rejected
              // startup refuse every later Start with a conflict, so one failed
              // scheduling attempt permanently wedged the Focus surface.
              sessionActiveRef.current = false;
              setStartedAt(null);
              startedAtRef.current = null;
              const idle = getModeDuration(currentModeRef.current, settingsRef.current);
              applyRemaining(idle);
              setTotalSeconds(idle);
              totalSecondsRef.current = idle;
              void clearPomodoroActiveTimer().catch(() => undefined);
              setPhaseAnnouncement(null);
            },
          },
        );
        // A failed startup surfaces as a screen state change (idle again) plus
        // a truthful command result; it never throws into a press handler.
        return outcome.outcome === 'failed'
          ? { outcome: 'failed', message: outcome.message }
          : { outcome: 'started' };
      } finally {
        // The claim ends here whether the startup became a session or was
        // recovered; `isStarting` is its rendered mirror.
        startInFlightRef.current = false;
        setIsStarting(false);
      }
    },
    [applyRemaining, clearAutoStartTimer, sessionClaims],
  );

  const startFocusSession = useCallback(
    (durationMinutes: number) => start(durationMinutes),
    [start],
  );

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  const handleSelectPreset = useCallback(
    async (preset: PomodoroPreset) => {
      // The live claims decide, never the render-time closure. Choosing a
      // preset while a session is accepted — including a startup still
      // awaiting its end notification — is a selection for the NEXT timer: the
      // clock of the running session is untouched, and so is the preset that
      // governs its auto-start, which is frozen with it at claim time.
      const sessionActive = isSessionActive(sessionClaims());
      const previousStoredPresetId = storedActivePresetId;
      const previousGoverningPreset = activePresetRef.current;
      setPresetApplyError(null);
      if (!sessionActive) {
        // Apply to the timer synchronously: the selection is a local
        // interaction, so the next Start must read the new durations even
        // while the durable write is still in flight.
        activePresetRef.current = preset;
      }
      setStoredActivePresetIdState(preset.id);
      setCompletionSummary(null);
      const nextSettings = {
        focusMinutes: preset.focusMinutes,
        shortBreakMinutes: preset.shortBreakMinutes,
        longBreakMinutes: preset.longBreakMinutes,
        sessionsBeforeLongBreak: preset.sessionsBeforeLongBreak,
      };
      if (!sessionActive) {
        settingsRef.current = { ...settingsRef.current, ...nextSettings };
        setSettings((prev) => ({ ...prev, ...nextSettings }));
        const duration = getModeDuration(currentModeRef.current, nextSettings);
        setTotalSeconds(duration);
        totalSecondsRef.current = duration;
        applyRemaining(duration);
        lastTickTime.current = null;
      }
      try {
        // Write the durations the timer will actually run FIRST: if that is
        // rejected nothing at all is persisted and the revert below is the
        // database's own state. The selection is written after, so a selection
        // failure leaves the highlight resolving from the saved durations
        // instead of claiming a rhythm the timer never adopted.
        if (!sessionActive) await savePomodoroSettings(nextSettings);
        await setActivePresetId(preset.id);
      } catch {
        // The write did not land. Reconcile the highlight and the idle timer
        // back to what SQLite actually holds, and say so instead of leaving an
        // unsaved selection on screen.
        setPresetApplyError('Could not save that preset. Try again.');
        setStoredActivePresetIdState(previousStoredPresetId);
        // The governing preset is frozen with an accepted session. A rejection
        // that lands AFTER Start must not revert it: `planSessionCompletion`
        // reads it for the next mode's auto-start, and the re-sync effect
        // refuses to repair it while a session owns the clock — so reverting
        // here would silently strip the running session's Sprint behaviour.
        // Idle timers still revert (nothing is running to protect).
        if (shouldRestoreGoverningPreset(isSessionActive(sessionClaims()))) {
          activePresetRef.current = previousGoverningPreset;
        }
        void loadPresets();
        void loadSettings();
      }
    },
    [applyRemaining, loadPresets, loadSettings, sessionClaims, storedActivePresetId],
  );

  useEffect(
    () =>
      registerCommandTimer({
        startFocusSession,
        isRunning,
        isPaused,
        // A startup still awaiting its notification is a session: a command
        // start must conflict with it, not queue a second timer.
        isStarting,
      }),
    [isPaused, isRunning, isStarting, registerCommandTimer, startFocusSession],
  );

  const pause = () => {
    void cancelScheduledNotification(notificationIdRef.current);
    notificationIdRef.current = null;
    lastTickTime.current = null;
    runningDeadlineMsRef.current = null;
    setIsRunning(false);
    setIsPaused(true);
    setShowWarning(false);
    setPhaseAnnouncement(`Paused — ${formatClock(remaining)} left`);
    // Persist the frozen countdown into the durable intent so Option A restores
    // paused state and never falsely completes a paused session.
    if (startedAtRef.current) {
      void savePomodoroActiveTimer({
        startedAtIso: startedAtRef.current.toISOString(),
        mode: currentMode,
        totalSeconds,
        completedFocus: completedFocusRef.current,
        notificationId: null,
        state: 'paused',
        runningDeadlineIso: null,
        pausedRemainingSeconds: remaining,
        linkedTodoId: pendingAssociationRef.current?.todoId ?? null,
        linkedTodoTitle: pendingAssociationRef.current?.todoTitle ?? null,
        linkedHabitId: pendingHabitRef.current?.habitId ?? null,
        linkedHabitName: pendingHabitRef.current?.habitName ?? null,
      }).catch(() => undefined);
    }
  };

  const resume = async () => {
    // RA-FOC-02: prevent overlapping rapid resume presses from double-scheduling.
    if (resumeInFlightRef.current || !isPaused) return;
    resumeInFlightRef.current = true;
    try {
      await cancelScheduledNotification(notificationIdRef.current);
      const { title, body } = timerEndNotificationCopy(currentMode);
      const id = await scheduleTimerEndNotification(remaining, title, body);
      notificationIdRef.current = id;
      if (Platform.OS !== 'web' && id == null) {
        setNotificationScheduleFailed(true);
      }
      const resumeNow = Date.now();
      const deadlineIso = computeResumeDeadlineIso(resumeNow, remaining);
      lastTickTime.current = resumeNow;
      runningDeadlineMsRef.current = new Date(deadlineIso).getTime();
      setIsRunning(true);
      setIsPaused(false);
      setPhaseAnnouncement('Resumed');
      if (startedAtRef.current) {
        void savePomodoroActiveTimer({
          startedAtIso: startedAtRef.current.toISOString(),
          mode: currentMode,
          totalSeconds,
          completedFocus: completedFocusRef.current,
          notificationId: id,
          state: 'running',
          runningDeadlineIso: deadlineIso,
          pausedRemainingSeconds: null,
          linkedTodoId: pendingAssociationRef.current?.todoId ?? null,
          linkedTodoTitle: pendingAssociationRef.current?.todoTitle ?? null,
          linkedHabitId: pendingHabitRef.current?.habitId ?? null,
          linkedHabitName: pendingHabitRef.current?.habitName ?? null,
        }).catch(() => undefined);
      }
    } finally {
      resumeInFlightRef.current = false;
    }
  };

  const miniBarToggleRef = useRef<() => void | Promise<void>>(() => {});
  useEffect(() => {
    miniBarToggleRef.current = () => {
      if (isRunning) {
        pause();
      } else if (isPaused) {
        return resume();
      }
    };
  });

  useEffect(() => {
    return registerFocusToggleHandler(() => miniBarToggleRef.current());
  }, [registerFocusToggleHandler]);

  /** Discard an in-flight session. Only ever called after confirmation. */
  const discardActiveSession = useCallback(() => {
    sessionActiveRef.current = false;
    clearAutoStartTimer();
    void cancelScheduledNotification(notificationIdRef.current);
    notificationIdRef.current = null;
    lastTickTime.current = null;
    runningDeadlineMsRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
    const duration = getModeDuration(currentMode, settings);
    applyRemaining(duration);
    setTotalSeconds(duration);
    totalSecondsRef.current = duration;
    setStartedAt(null);
    startedAtRef.current = null;
    setShowWarning(false);
    setCompletionSummary(null);
    completionDoneRef.current = false;
    // Abandoned sessions are never logged; drop the durable intent too.
    void clearPomodoroActiveTimer().catch(() => undefined);
    setPhaseAnnouncement('Session ended — nothing logged');
  }, [applyRemaining, clearAutoStartTimer, currentMode, settings]);

  /**
   * End an in-flight focus or break session. Ending is the only discard, so
   * it always confirms first; cancelling or dismissing keeps the clock, the
   * scheduled notification, and the durable intent exactly as they were.
   */
  const requestEndSession = useCallback(async () => {
    const targetStartedAtIso = startedAtRef.current?.toISOString() ?? null;
    if (!sessionActiveRef.current || targetStartedAtIso === null) return;
    const isBreak = currentModeRef.current !== 'focus';
    const confirmed = await confirm({
      title: isBreak ? 'End this break?' : 'End this focus session?',
      message: isBreak
        ? "This unfinished break won't be logged."
        : "This unfinished session won't be logged.",
      confirmLabel: isBreak ? 'End break' : 'End session',
      cancelLabel: isBreak ? 'Keep break' : 'Keep focusing',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    // The dialog can outlive the session it opened against. Natural
    // completion logs that session; auto-start may already have begun the
    // next one. Confirming then must not discard either outcome.
    const stillThatSession =
      sessionActiveRef.current && startedAtRef.current?.toISOString() === targetStartedAtIso;
    if (!stillThatSession) return;
    discardActiveSession();
  }, [confirm, discardActiveSession]);

  const dismissCompletionSummary = () => setCompletionSummary(null);

  const startBreakFromSummary = () => {
    setCompletionSummary(null);
    // Existing flow: `start()` launches the already-advanced next mode.
    void start();
  };

  // Behavior source for auto-start flags: stored selection, else the preset
  // matching current durations, else Classic (never a silent default).
  const activePreset = resolveActivePreset(presets, storedActivePresetId, settings);
  useEffect(() => {
    // The governing preset of an accepted session is frozen with it: a selection
    // landing mid-session governs the NEXT timer, and the effect that would
    // otherwise re-sync it must not reach back into the running session.
    // Re-syncing on the transition out of a session keeps the idle timer
    // following the stored selection again.
    if (sessionActiveRef.current) return;
    activePresetRef.current = activePreset;
  }, [activePreset, isStarting, isPaused, isRunning]);

  // Chip highlight: the stored selection while valid, else whichever preset
  // the current durations actually equal — manual edits move/clear it.
  const highlightedPresetId =
    findPresetById(presets, storedActivePresetId)?.id ??
    matchPresetBySettings(presets, settings)?.id ??
    null;

  const upNextMode = getNextMode(
    currentMode,
    currentMode === 'focus' ? completedFocus + 1 : completedFocus,
    settings,
  );
  const upNextMinutes = Math.round(getModeDuration(upNextMode, settings) / 60);

  const cycleSentence = describeCyclePosition({
    mode: currentMode,
    completedFocus,
    settings,
  });

  // Reduced-chrome active sessions and the completion-summary overlay.
  // `isStarting` is part of the active-session class: a session accepted for
  // start withdraws configuration from the first render after the press.
  const activeSession = isStarting || isRunning || isPaused;
  const summaryVisible = completionSummary !== null && !activeSession;
  const showConfiguration = mayOfferConfiguration(
    { starting: isStarting, active: isRunning || isPaused },
    summaryVisible,
  );
  const idleUntouched = showConfiguration && remaining === totalSeconds;

  // Historical models are derived only when the History disclosure is open;
  // the one-second tick must never recompute or mount them.
  const todayKey = toDateKey(new Date());
  const focusStats = useMemo(
    () => (showHistory ? computeFocusStats(sessions, new Date()) : null),
    [showHistory, sessions],
  );
  const pomodoroHeatmapDays = useMemo(
    () => (showHistory ? buildPomodoroHeatmapDays(sessions, 364) : []),
    [showHistory, sessions],
  );
  const pomodoroStreak = useMemo(
    () => (showHistory ? computePomodoroStreakFromHeatmapDays(pomodoroHeatmapDays) : 0),
    [showHistory, pomodoroHeatmapDays],
  );
  // Today's total including the just-finished session even before the history
  // reload lands (exact started_at match against the loaded rows).
  const summaryTodayMinutes = useMemo(() => {
    if (completionSummary === null) return 0;
    let todayMinutes = 0;
    for (const session of sessions) {
      if (
        session.session_type === 'focus' &&
        toDateKey(new Date(session.started_at)) === todayKey
      ) {
        todayMinutes += Math.max(0, Math.round(session.duration_seconds / 60));
      }
    }
    const alreadyCounted = sessions.some(
      (session) => session.started_at === completionSummary.startedAtIso,
    );
    return todayMinutes + (alreadyCounted ? 0 : completionSummary.minutes);
  }, [completionSummary, sessions, todayKey]);

  const minutes = String(Math.floor(remaining / 60)).padStart(2, '0');
  const seconds = String(remaining % 60).padStart(2, '0');
  // Staged sapling + session ring progress. The stage moves only when a
  // 25/50/75% threshold is crossed — static between stages, an event, never
  // ambient motion (§9 C6).
  const sessionProgress = activeSession && totalSeconds > 0 ? 1 - remaining / totalSeconds : 0;
  const growthStage = activeSession
    ? Math.min(SAPLING_SIZES.length - 1, Math.floor(sessionProgress * 4))
    : 0;
  const startLabel =
    currentMode === 'focus' ? 'Start focus' : `Start ${getModeLabel(currentMode).toLowerCase()}`;

  /**
   * On-request timer status: phase plus remaining time, never per-second. The
   * completion wording wins only when no session of any kind is in flight.
   */
  const phaseActive = isStarting || isRunning || isPaused;
  const completedVisible = summaryVisible && completionSummary !== null && !phaseActive;
  const timerStatus = completedVisible
    ? `Completed, ${completionSummary?.minutes} minutes focused`
    : resolveTimerStatus(renderedPhase, getModeLabel(currentMode), `${minutes}:${seconds}`);

  const timerText = (
    <Text
      className="text-center text-5xl"
      variant="metricLg"
      // The `text-5xl` class is the stable e2e size hook; metricLg (56/68) is
      // re-applied inline because a class-declared size wins over the role's.
      style={{
        fontSize: typography.metricLg.fontSize,
        lineHeight: typography.metricLg.lineHeight,
      }}
      accessibilityLabel={timerStatus}
    >
      {minutes}:{seconds}
    </Text>
  );

  return (
    <Screen scroll>
      <ScreenSection>
        <PageHeader title="Focus" />
      </ScreenSection>

      <BackgroundWarning visible={showWarning} onDismiss={() => setShowWarning(false)} />

      {presetApplyError && !showConfiguration ? (
        <ScreenSection>
          {/* The preset surfaces are withdrawn while a session owns the clock,
              so a rejection that lands AFTER Start has none of them left to
              report on. This makes the failure visible without ever touching
              the running session (the governing preset is deliberately kept).
              Mutually exclusive with the inline copy beside the selector, so
              the failure is never reported twice. */}
          <Text accessibilityRole="alert" variant="bodyMd" style={{ color: tokens.dangerText }}>
            {presetApplyError}
          </Text>
        </ScreenSection>
      ) : null}

      {interruptedNotice ||
      recoveredNotice ||
      logSaveFailed ||
      notificationScheduleFailed ||
      startFailedNotice ? (
        <ScreenSection>
          {interruptedNotice ? (
            <View
              className="mb-3 rounded-2xl border px-3 py-2"
              style={{ borderColor: tokens.border }}
            >
              <Text className="text-sm font-medium" style={{ color: tokens.text }}>
                {interruptedNotice.title}
              </Text>
              <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
                {interruptedNotice.body}
              </Text>
              <View className="mt-2 self-start">
                <Button
                  label="Dismiss"
                  variant="ghost"
                  onPress={() => setInterruptedNotice(null)}
                />
              </View>
            </View>
          ) : null}
          {recoveredNotice ? (
            <View
              className="mb-3 rounded-2xl border px-3 py-2"
              style={{
                borderColor: tokens.successBorder,
                backgroundColor: tokens.successBackground,
              }}
            >
              <Text className="text-sm font-medium" style={{ color: tokens.successText }}>
                {recoveredNotice.title}
              </Text>
              <Text className="mt-0.5 text-xs" style={{ color: tokens.successText }}>
                {recoveredNotice.body}
              </Text>
              <View className="mt-2 self-start">
                <Button label="Dismiss" variant="ghost" onPress={() => setRecoveredNotice(null)} />
              </View>
            </View>
          ) : null}
          {notificationScheduleFailed ? (
            <View
              className="mb-3 rounded-2xl border px-3 py-2"
              style={{
                borderColor: tokens.warningBorder,
                backgroundColor: tokens.warningBackground,
              }}
            >
              <Text className="text-sm font-medium" style={{ color: tokens.warningText }}>
                End notification was not scheduled
              </Text>
              <Text className="mt-0.5 text-xs" style={{ color: tokens.warningText }}>
                The countdown is still running. Notification permission or scheduling failed, so you
                may not be alerted when it ends.
              </Text>
              <View className="mt-2 self-start">
                <Button
                  label="Dismiss"
                  variant="ghost"
                  onPress={() => setNotificationScheduleFailed(false)}
                />
              </View>
            </View>
          ) : null}
          {logSaveFailed ? (
            <View className="rounded-2xl border px-3 py-2" style={{ borderColor: tokens.border }}>
              <Text className="text-sm font-medium" style={{ color: tokens.text }}>
                A completed focus could not be saved
              </Text>
              <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
                Storage kept failing after several retries, so that session is missing from your
                history.
              </Text>
              <View className="mt-2 self-start">
                <Button label="Dismiss" variant="ghost" onPress={() => setLogSaveFailed(false)} />
              </View>
            </View>
          ) : null}
          {startFailedNotice ? (
            <View
              className="mt-3 rounded-2xl border px-3 py-2"
              style={{
                borderColor: tokens.warningBorder,
                backgroundColor: tokens.warningBackground,
              }}
            >
              <Text className="text-sm font-medium" style={{ color: tokens.warningText }}>
                The timer did not start
              </Text>
              <Text className="mt-0.5 text-xs" style={{ color: tokens.warningText }}>
                The countdown could not be scheduled, so nothing was recorded. Try starting the
                timer again.
              </Text>
              <View className="mt-2 self-start">
                <Button
                  label="Dismiss"
                  variant="ghost"
                  onPress={() => setStartFailedNotice(false)}
                />
              </View>
            </View>
          ) : null}
        </ScreenSection>
      ) : null}

      <ScreenSection>
        {/* §6 hero face: `Text` forces the Card's AA ink unless a caller passes
            an explicit `style.color`, which opts out. No text on this face may
            set a muted color or dim with opacity — both fail AA on Grape. */}
        <Card variant="hero" accentColor={COLOR} className="mb-0">
          <View
            accessibilityRole="timer"
            accessibilityLabel={TIMER_REGION_LABEL}
            className="w-full items-center"
          >
            <Text className="text-xs font-medium uppercase tracking-wide">
              {summaryVisible
                ? 'Session complete'
                : resolvePhaseHeadline(renderedPhase, getModeLabel(currentMode))}
            </Text>

            {summaryVisible && completionSummary ? (
              <>
                {/* Session completion emblem — inline and non-blocking. */}
                <View className="mt-2">
                  <ModuleArt kind="focus" size={72} />
                </View>
                <Text
                  className="mt-2 text-center"
                  variant="metric"
                  accessibilityLabel={timerStatus}
                >
                  Focused {completionSummary.minutes} min
                </Text>
                {completionSummary.linkedTodoTitle ? (
                  <Text className="mt-1 text-center text-sm" numberOfLines={1}>
                    {completionSummary.linkedTodoTitle}
                  </Text>
                ) : null}
                <Text className="mt-1 text-center text-xs">
                  {summaryTodayMinutes} min focused today
                </Text>
              </>
            ) : (
              <>
                <View className="mt-2 h-[68px] items-end justify-end">
                  <ModuleArt kind="focus" size={SAPLING_SIZES[growthStage]} />
                </View>
                {activeSession ? (
                  <ProgressRing
                    progress={sessionProgress}
                    size={220}
                    stroke={12}
                    accentColor={MODULE_TILES.focus.onTileFill}
                    trackColor={MODULE_TILES.focus.onTileTrack}
                  >
                    {timerText}
                  </ProgressRing>
                ) : (
                  timerText
                )}
              </>
            )}

            {cycleSentence ? (
              <Text className="mt-2 text-center text-xs" accessibilityRole="text">
                {cycleSentence}
              </Text>
            ) : null}

            {activeSession && pendingAssociation ? (
              <Text className="mt-2 text-center text-xs" numberOfLines={1}>
                Focusing on “{pendingAssociation.todoTitle}”
              </Text>
            ) : null}

            {phaseAnnouncement ? (
              <Text accessibilityLiveRegion="polite" className="mt-1 text-center text-xs">
                {phaseAnnouncement}
              </Text>
            ) : null}
          </View>

          <View className="mt-4 gap-3">
            {summaryVisible && completionSummary ? (
              <>
                {notePromptSessionId ? (
                  <SessionNotePrompt
                    sessionId={notePromptSessionId}
                    onSaved={() => {
                      setNotePromptSessionId(null);
                      void loadHistory();
                    }}
                    onDismiss={() => setNotePromptSessionId(null)}
                  />
                ) : null}
                <View className="flex-row flex-wrap gap-3">
                  <View className="min-w-[8rem] flex-1">
                    <Button
                      label={startLabel}
                      size="lg"
                      onPress={startBreakFromSummary}
                      color={SOLID}
                      fullWidth
                    />
                  </View>
                  <View className="min-w-[8rem] flex-1">
                    <Button
                      label="Done"
                      variant="ghost"
                      onColor={COLOR}
                      onPress={dismissCompletionSummary}
                      fullWidth
                    />
                  </View>
                </View>
              </>
            ) : null}

            {idleUntouched ? (
              <Button
                label={startLabel}
                size="lg"
                onPress={() => void start()}
                color={SOLID}
                fullWidth
              />
            ) : null}

            {/* Exactly one startup action: the press is accepted and its
                end-notification scheduling is pending, so Start is shown once,
                disabled, and labelled. No second Start button exists in this
                phase, and the clock above is the selected duration, not a
                countdown that already started. */}
            {isStarting ? (
              <Button
                label="Starting…"
                accessibilityLabel={`${startLabel} — starting`}
                variant="ghost"
                onColor={COLOR}
                disabled
                onPress={() => {}}
                fullWidth
              />
            ) : null}

            {isRunning ? (
              <View className="flex-row flex-wrap gap-3">
                <View className="min-w-[6rem] flex-1">
                  <Button label="Pause" variant="secondary" onPress={pause} fullWidth />
                </View>
                <View className="min-w-[6rem] flex-1">
                  {/* Ghost face = transparent, so the label is painted on the
                      hero's fixed Grape fill: it must be derived from THAT
                      fill, not `tokens.background`. */}
                  <Button
                    label="End"
                    variant="ghost"
                    onColor={COLOR}
                    onPress={() => void requestEndSession()}
                    fullWidth
                  />
                </View>
              </View>
            ) : null}

            {isPaused ? (
              <View className="flex-row flex-wrap gap-3">
                <View className="min-w-[6rem] flex-1">
                  <Button label="Resume" onPress={() => void resume()} color={SOLID} fullWidth />
                </View>
                <View className="min-w-[6rem] flex-1">
                  <Button
                    label="End"
                    variant="ghost"
                    onColor={COLOR}
                    onPress={() => void requestEndSession()}
                    fullWidth
                  />
                </View>
              </View>
            ) : null}

            {showConfiguration ? (
              <Text className="text-center text-xs">
                Up next: {getModeLabel(upNextMode)} ({upNextMinutes} min)
              </Text>
            ) : null}
          </View>
        </Card>
      </ScreenSection>

      {notePromptSessionId && showConfiguration ? (
        <ScreenSection>
          <Card variant="standard" accentColor={COLOR} className="mb-0">
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              Session complete
            </Text>
            <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
              Add an optional note to remember what this session was for.
            </Text>
            <View className="mt-3">
              <SessionNotePrompt
                sessionId={notePromptSessionId}
                onSaved={() => {
                  setNotePromptSessionId(null);
                  void loadHistory();
                }}
                onDismiss={() => setNotePromptSessionId(null)}
              />
            </View>
          </Card>
        </ScreenSection>
      ) : null}

      {showConfiguration ? (
        <ScreenSection>
          <Card variant="standard" accentColor={COLOR} className="mb-0">
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              Session length
            </Text>
            <View className="mt-3">
              <SegmentedControl
                options={(['focus', 'short_break', 'long_break'] as PomodoroMode[]).map((mode) => ({
                  value: mode,
                  label: getModeLabel(mode),
                }))}
                value={currentMode}
                // CG-12 (`docs/testing/known-gaps.md`): the mode tabs are the
                // Focus surface's primary control, and a 36pt face is a 36px
                // DOM box on web (`hitSlop` never reaches the DOM). Ask the
                // shared control for a real 44pt face — layout, not slop.
                minSegmentHeight={44}
                onChange={(mode) => {
                  // The guard is synchronous and reads the live claims, so it
                  // holds for a stale render, a queued press, a keyboard arrow,
                  // and a callback captured before Start. A mode switch resets
                  // timer references, so it may never run against a session
                  // that is already claimed — including one whose notification
                  // is still being scheduled.
                  if (!mayMutateConfiguration(sessionClaims())) return;
                  clearAutoStartTimer();
                  // Idle-only control: configuration never discards a session,
                  // so switching here just selects the next timer to run.
                  setCompletionSummary(null);
                  setCurrentMode(mode);
                  currentModeRef.current = mode;
                  const d = getModeDuration(mode, settings);
                  setTotalSeconds(d);
                  totalSecondsRef.current = d;
                  applyRemaining(d);
                  lastTickTime.current = null;
                  setStartedAt(null);
                  startedAtRef.current = null;
                }}
                accentColor={COLOR}
                accessibilityLabel="Focus timer mode"
              />
            </View>
            <View className="mt-4">
              <PomodoroPresetSelector
                presets={presets}
                activePresetId={highlightedPresetId}
                onSelect={(p) => void handleSelectPreset(p)}
              />
              {presetApplyError ? (
                <Text
                  accessibilityRole="alert"
                  variant="bodyMd"
                  style={{ color: tokens.dangerText }}
                  className="mt-2"
                >
                  {presetApplyError}
                </Text>
              ) : null}
            </View>
            <View className="mt-3 flex-row flex-wrap gap-2">
              <Button
                label="Edit durations"
                variant="ghost"
                onPress={() => setShowSettings((v) => !v)}
              />
              <Button
                label="Manage presets"
                accessibilityLabel="Manage presets"
                variant="ghost"
                onPress={() => setPresetManagerVisible(true)}
              />
            </View>
          </Card>
        </ScreenSection>
      ) : null}

      {showSettings ? (
        <ScreenSection>
          <PomodoroSettingsInline
            settings={settings}
            onSave={handleSaveSettings}
            onCancel={() => setShowSettings(false)}
          />
        </ScreenSection>
      ) : null}

      {showConfiguration && currentMode === 'focus' ? (
        <ScreenSection>
          <Card variant="standard" accentColor={COLOR} className="mb-0">
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              Link a task or habit
            </Text>
            <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
              {pendingAssociation || pendingHabit
                ? `Next focus will be linked to ${[
                    pendingAssociation ? `“${pendingAssociation.todoTitle}”` : null,
                    pendingHabit ? `“${pendingHabit.habitName}”` : null,
                  ]
                    .filter(Boolean)
                    .join(' + ')}.`
                : 'Optionally attach an open task or habit to your next focus session.'}
            </Text>
            {showLinkTodo ? (
              <View className="mt-3 gap-3">
                <TodoAssociationPicker
                  todos={todos}
                  habits={habits}
                  selected={pendingAssociation}
                  selectedHabit={pendingHabit}
                  onSelect={setPendingAssociation}
                  onSelectHabit={setPendingHabit}
                  onRetryLoad={() => void loadTodos()}
                  loading={todosLoading}
                />
                <View className="self-start">
                  <Button label="Done" variant="ghost" onPress={() => setShowLinkTodo(false)} />
                </View>
              </View>
            ) : (
              <View className="mt-3 self-start">
                <Button
                  label={
                    pendingAssociation || pendingHabit
                      ? 'Change linked task or habit'
                      : 'Choose a task or habit'
                  }
                  variant="ghost"
                  onPress={() => {
                    setShowLinkTodo(true);
                    if (todos.length === 0 && habits.length === 0) void loadTodos();
                  }}
                />
              </View>
            )}
          </Card>
        </ScreenSection>
      ) : null}

      {showConfiguration ? (
        <ScreenSection>
          <View className="self-start">
            <Button
              label={showHistory ? 'Hide history' : 'History'}
              variant="ghost"
              onPress={() => setShowHistory((v) => !v)}
            />
          </View>
        </ScreenSection>
      ) : null}

      {showConfiguration && showHistory ? (
        <ScreenSection className="mb-0">
          <Card variant="standard" accentColor={COLOR} className="mb-0">
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              Focus history
            </Text>
            <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
              Recent sessions, garden, and the last 52 weeks of activity.
            </Text>
            <View className="mt-3 flex-row flex-wrap gap-3">
              <View className="min-w-[200px] flex-1">
                <FeatureStatCard
                  accentColor={COLOR}
                  textColor={textColor}
                  icon="timer"
                  title="Focus sessions"
                  value={sessions.length}
                  subtitle="Last 52 weeks"
                  note={sessions.length > 0 ? 'Completed focus sessions' : 'No sessions logged yet'}
                />
              </View>
              <View className="min-w-[200px] flex-1">
                <FeatureStatCard
                  accentColor={COLOR}
                  textColor={textColor}
                  icon="local-fire-department"
                  title="Current streak"
                  value={pomodoroStreak}
                  subtitle="Consecutive focus days"
                  note={
                    pomodoroStreak > 0
                      ? 'Keep the streak alive'
                      : 'Your next session starts the streak'
                  }
                />
              </View>
            </View>
            {focusStats ? (
              <View className="mt-3 flex-row flex-wrap gap-3">
                <View className="min-w-[110px] flex-1">
                  <FeatureStatCard
                    accentColor={COLOR}
                    textColor={textColor}
                    icon="today"
                    title="Today"
                    value={`${focusStats.todayMinutes}m`}
                    subtitle={`${focusStats.todaySessions} session${focusStats.todaySessions === 1 ? '' : 's'}`}
                    note={focusStats.todayMinutes > 0 ? 'Focused today' : 'No focus yet today'}
                  />
                </View>
                <View className="min-w-[110px] flex-1">
                  <FeatureStatCard
                    accentColor={COLOR}
                    textColor={textColor}
                    icon="date-range"
                    title="This week"
                    value={`${focusStats.weekMinutes}m`}
                    subtitle={`${focusStats.weekSessions} session${focusStats.weekSessions === 1 ? '' : 's'}`}
                    note="Last 7 days"
                  />
                </View>
                <View className="min-w-[110px] flex-1">
                  <FeatureStatCard
                    accentColor={COLOR}
                    textColor={textColor}
                    icon="insights"
                    title="30 days"
                    value={`${focusStats.thirtyDayMinutes}m`}
                    subtitle={
                      focusStats.bestDay
                        ? `Best day ${focusStats.bestDay.minutes}m`
                        : `${focusStats.thirtyDaySessions} sessions`
                    }
                    note={
                      focusStats.bestDay ? `Best on ${focusStats.bestDay.dateKey}` : 'No data yet'
                    }
                  />
                </View>
              </View>
            ) : null}
            <View className="mt-4">
              <RecentSessionsList
                sessions={sessions}
                onEdit={(session) => {
                  setMetaEditSession(session);
                  if (todos.length === 0) void loadTodos();
                }}
              />
            </View>
            <View className="mt-4">
              <GardenGrid sessions={sessions} />
            </View>
            <View className="mt-6 w-full min-w-0 items-center justify-center">
              <GitHubHeatmap days={pomodoroHeatmapDays} color={COLOR} weeks={52} />
            </View>
          </Card>
        </ScreenSection>
      ) : null}

      <PomodoroPresetManagerModal
        visible={presetManagerVisible}
        presets={presets}
        onClose={() => setPresetManagerVisible(false)}
        onChanged={() => void refresh()}
      />
      <SessionMetaEditModal
        visible={metaEditSession !== null}
        session={metaEditSession}
        todos={todos}
        todosLoading={todosLoading}
        onClose={() => setMetaEditSession(null)}
        onRetryLoadTodos={() => void loadTodos()}
        onSaved={() => {
          setMetaEditSession(null);
          void refresh();
        }}
      />
      {confirmationDialog}
    </Screen>
  );
}

/** MM:SS for a remaining-seconds value, used in status announcements. */
function formatClock(totalSeconds: number): string {
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
