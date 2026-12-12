import { Text } from '@/core/ui/Text';
import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { Animated, AppState, Pressable, TextInput, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { WorkoutIcon } from '@/core/ui/illustrations/icons';
import { HeroPanel, MetricTrio, TwoColumnGrid, WorkspacePage } from '@/core/ui/layout';
import { ModuleArt } from '@/core/ui/artwork';
import { ProgressBar } from '@/core/ui/ProgressBar';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { TextField } from '@/core/ui/TextField';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { useMotionDuration } from '@/core/theme/motion';
import { useCheckBurst } from '@/core/ui/motion/useCheckBurst';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
import { fonts, radius } from '@/core/theme/designTokens';
import { emitRewardFeedback } from '@/lib/rewardFeedback';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { ExerciseDiagramCard } from './ExerciseDiagramCard';
import { setCheckNodeVisual } from './workoutSessionSet.visual';
import { useGamification } from '@/features/gamification/gamificationContext';
import {
  buildPreviousSetLookup,
  buildSessionExerciseInputs,
  buildTimerSequence,
  collectSessionSetRecords,
  computeSessionTotalSets,
  computeSessionTotalVolume,
  estimate1RM,
  findNewPersonalRecords,
  formatWorkoutTime,
  buildSessionLogExercises,
  lookupPreviousSet,
  parseOptionalMeasurement,
  recommendProgression,
  resolveTrainingWeightUnit,
  summarizeCompletedSets,
  type EnteredSetValues,
  type LoggedSet,
  type PhaseDisposition,
  type PreviousSetLookup,
  type TimerPhase,
} from './workout.domain';
import {
  appendAddedSets,
  buildExerciseSetRows,
  buildSessionProgress,
  canAddSetToExercise,
  remapCurrentIndex,
  remapPhaseIndices,
  remapSessionMaps,
  resolveSessionSave,
  buildWorkoutFinishCelebration,
  type SetRow,
} from './workoutSessionView';
import { tickCountdown } from './workoutTimerTick';
import {
  clearWorkoutPendingSave,
  clearWorkoutSessionDraft,
  listLoggedSetsForExerciseNames,
  listRecentLoggedSets,
  listRecentWorkoutSetOutcomes,
  logWorkoutSession,
  loadRestSecondsDefault,
  getWorkoutPreferences,
  saveRestSecondsDefault,
  saveWorkoutPendingSave,
  saveWorkoutSessionDraft,
} from './workout.data';
import { cancelScheduledNotification, scheduleTimerEndNotification } from '@/lib/notifications';
import { createSubmitGuard } from '@/lib/submitGuard';
import { sanitizeNumericInput } from '@/lib/numericInput';
import {
  DEFAULT_REST_SECONDS,
  REST_SECONDS_MAX,
  REST_SECONDS_MIN,
  REST_SECONDS_STEP,
  clampRestSeconds,
} from './restTimerPreferences';
import type { WorkoutEffortScale, WorkoutWeightUnit } from '@/core/db/types';
import type { RoutineWithExercises } from './types';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { USE_NATIVE_DRIVER } from '@/core/ui/nativeDriver';

const WORKOUT_COLOR = SECTION_COLORS.workout;

/** How long the live PR celebration stays on screen before auto-dismissing. */
const PR_NOTICE_VISIBLE_MS = 4000;

/** Whole numbers stay bare; fractional estimates keep one decimal. */
function formatMetricNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** §6 set-check geometry: a 32px face inside the 48pt target. */
const SET_NODE_FACE = 32;
const SET_NODE_TARGET = 48;

type SetCheckNodeProps = {
  /** Renders the completed (Coral) face; false renders the actionable face. */
  checked: boolean;
  /** Accessible name of the live control (omit on the read-only mark). */
  label?: string;
  /** Supplied only while the set is still actionable — commits on press. */
  onPress?: () => void;
};

/**
 * SetCheckNode — the in-session set control (P16 §"Workout session").
 *
 * A 32pt face (`radius.full`) inside a 48pt target. Actionable rows render the
 * live control: a surface face with a ≥3:1 ink outline that commits the set on
 * press (honest `button` role, existing `Complete set N` label) and plays the
 * §5.8 `light` moment — a check burst (`useCheckBurst`) plus one light haptic
 * (`emitRewardFeedback('light')`), never an XP float or a mascot, with a
 * keyboard `:focus-visible` ring painted outside the face. Already-performed
 * rows render the same node checked (Coral bright face, ≥3:1 lip outline and a
 * ✓ glyph chosen against that fill — see `setCheckNodeVisual`), non-interactive
 * exactly as the previous read-only completed rows were.
 *
 * Reduced motion: opacity cross-fade only, no scale, no dots.
 */
function SetCheckNode({ checked, label, onPress }: SetCheckNodeProps) {
  const { tokens } = useAppTheme();
  const burst = useCheckBurst();
  const focus = useKeyboardFocusRing(tokens.accent);
  const visual = setCheckNodeVisual({
    checked,
    surface: tokens.surface,
    text: tokens.text,
    textMuted: tokens.textMuted,
    onSolid: tokens.onSolid,
  });

  const dotSpread = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(0.01, burst.burstProgress.value) }],
  }));

  const activate = () => {
    burst.trigger();
    // A landed set is the light tier: one short haptic, no chime (§5.8).
    emitRewardFeedback('light');
    onPress?.();
  };

  const face = (
    <View
      style={{
        width: SET_NODE_FACE,
        height: SET_NODE_FACE,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: visual.outline,
        backgroundColor: visual.face,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? <MaterialIcons name="check" size={20} color={visual.glyphInk} /> : null}
    </View>
  );

  const node = (
    <Reanimated.View style={onPress ? burst.nodeStyle : null}>
      {onPress && burst.burstCount > 0 ? (
        <Reanimated.View
          pointerEvents="none"
          style={[
            burst.burstStyle,
            dotSpread,
            {
              position: 'absolute',
              top: (SET_NODE_TARGET - SET_NODE_FACE) / 2,
              left: (SET_NODE_TARGET - SET_NODE_FACE) / 2,
              width: SET_NODE_FACE,
              height: SET_NODE_FACE,
            },
          ]}
        >
          {Array.from({ length: burst.burstCount }, (_, index) => {
            const angle = (index / burst.burstCount) * Math.PI * 2;
            return (
              <View
                key={index}
                style={{
                  position: 'absolute',
                  top: SET_NODE_FACE / 2 - 2.5 + Math.sin(angle) * 22,
                  left: SET_NODE_FACE / 2 - 2.5 + Math.cos(angle) * 22,
                  width: 5,
                  height: 5,
                  borderRadius: radius.full,
                  backgroundColor: WORKOUT_COLOR,
                }}
              />
            );
          })}
        </Reanimated.View>
      ) : null}
      {face}
    </Reanimated.View>
  );

  if (!onPress) {
    // Read-only completion mark: decorative, exactly like the previous
    // completed-row icon (no control is introduced for a performed set).
    return (
      <View
        className="items-center justify-center"
        style={{ width: SET_NODE_TARGET, height: SET_NODE_TARGET }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        {node}
      </View>
    );
  }

  return (
    <Pressable
      onPress={activate}
      accessibilityRole="button"
      accessibilityLabel={label}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      className="items-center justify-center"
      style={[{ width: SET_NODE_TARGET, height: SET_NODE_TARGET }, focus.focusRingStyle]}
    >
      {node}
    </Pressable>
  );
}

/** Keep a restored phase cursor inside the (possibly edited) sequence. */
function clampPhaseIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), length - 1);
}

/** Draft state replayed into a resumed session. */
export type SessionResume = {
  phaseIndex: number;
  startedAtMs: number;
  endedAtMs?: number;
  elapsedSeconds: number;
  /** Prior-phase outcomes saved with the draft (empty for legacy drafts). */
  dispositions?: Record<number, PhaseDisposition>;
  /** Entered measurements saved with the draft (absent for legacy drafts). */
  enteredSets?: Record<number, EnteredSetValues>;
  /** The unit the resumed measurements were typed in (drafts written before
   *  this field existed keep the live preference). */
  weightUnit?: WorkoutWeightUnit;
  /** Seconds left on the resumed phase when the draft was written. */
  remainingSeconds?: number;
  /** Session-local added sets by engine exercise index, replayed on resume. */
  addedSets?: Record<number, number>;
  /**
   * Restored from a PENDING-SAVE state rather than a resumable draft
   * (`AUD-SH04-B`): the session already reached its summary and only the save is
   * outstanding, so the screen opens on the summary with every value restored.
   */
  alreadyFinished?: boolean;
  notes?: string;
  effortScale?: WorkoutEffortScale;
};

type Props = {
  routine: RoutineWithExercises;
  onFinish: () => void;
  onCancel: () => void;
  /** Present when the session was resumed from a persisted draft. */
  resume?: SessionResume;
};

export function WorkoutSessionScreen({ routine, onFinish, onCancel, resume }: Props) {
  const { tokens, sectionAccents } = useAppTheme();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { claimAction, recordAction, celebrate } = useGamification();
  // Rest policy (Option A): stored `rest_seconds === 0` is intentional no
  // rest and runs back-to-back. The preference below only seeds sets created
  // afterwards — it never rewrites this live sequence. Mid-session tweaks stay
  // local until explicitly saved ("Save as default").
  const [restDefault, setRestDefault] = useState<number | null>(null);
  const [persistedRestDefault, setPersistedRestDefault] = useState<number | null>(null);
  const [effortScale, setEffortScale] = useState<WorkoutEffortScale>(resume?.effortScale ?? 'off');
  // The user's weight unit (same resolution as the body-weight modal): stamped
  // on logged sets so history never fabricates 'kg' for an lb user. A resumed
  // session adopts the unit its draft was written in, so a preference change
  // while the session sat paused cannot reinterpret the typed numbers.
  const [weightUnit, setWeightUnit] = useState<WorkoutWeightUnit>(resume?.weightUnit ?? 'kg');
  // The engine exercises, mapped once. The live sequence composes these
  // with any session-local added sets — the routine template is never written.
  const baseExercises = useMemo(() => buildSessionExerciseInputs(routine), [routine]);

  // Session-local added sets, keyed by engine exercise index. Persisted with
  // the draft so a resumed session reconstructs the identical sequence.
  const [addedSets, setAddedSets] = useState<Record<number, number>>(() => ({
    ...(resume?.addedSets ?? {}),
  }));
  const effectiveExercises = useMemo(
    () => appendAddedSets(baseExercises, addedSets),
    [baseExercises, addedSets],
  );
  const sequence = useMemo(() => buildTimerSequence(effectiveExercises), [effectiveExercises]);
  const [showFormGuide, setShowFormGuide] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadRestSecondsDefault(), getWorkoutPreferences()]).then(
      ([seconds, preferences]) => {
        if (!cancelled) {
          setRestDefault(seconds);
          setPersistedRestDefault(seconds);
          if (!resume?.effortScale) setEffortScale(preferences.effortScale);
          // Never relabel a resumed draft's numbers: its unit wins.
          if (!resume?.weightUnit) {
            setWeightUnit(resolveTrainingWeightUnit(preferences));
          }
        }
      },
    );
    // Seed entry defaults and retain skipped/unknown outcomes for progression.
    void Promise.all([listRecentLoggedSets(), listRecentWorkoutSetOutcomes()])
      .then(([rows, outcomes]) => {
        if (!cancelled) {
          setRecentLoggedSets(rows);
          setRecentSetOutcomes(outcomes);
        }
      })
      .catch(() => {
        // Defaults stay empty when history cannot be read.
      });
    return () => {
      cancelled = true;
    };
  }, [resume?.effortScale, resume?.weightUnit]);

  const handleAdjustRestDefault = (delta: number) => {
    // Session-local only: future workouts are unaffected until the user
    // presses "Save as default".
    const next = clampRestSeconds((restDefault ?? DEFAULT_REST_SECONDS) + delta);
    setRestDefault(next);
    setRestPersistError(false);
  };

  const [restPersistError, setRestPersistError] = useState(false);

  const handlePersistRestDefault = () => {
    if (restDefault === null) return;
    void saveRestSecondsDefault(restDefault).then((persisted) => {
      if (persisted) {
        setPersistedRestDefault(restDefault);
        setRestPersistError(false);
      } else {
        // The write is retriable; the adjustable value stays as-is.
        setRestPersistError(true);
      }
    });
  };

  // A resumed session restarts paused at the saved phase cursor, replaying the
  // draft's saved dispositions and entered measurements. Legacy drafts (which
  // predate those fields) reconstruct with prior phases counted as completed
  // and their measurements unrecorded.
  const resumedIndex = resume ? clampPhaseIndex(resume.phaseIndex, sequence.length) : 0;
  const [currentIndex, setCurrentIndex] = useState(resumedIndex);
  const [remaining, setRemaining] = useState(() => {
    const phase = sequence[resumedIndex];
    if (!phase) return 0;
    const saved = Math.round(resume?.remainingSeconds ?? NaN);
    if (!Number.isFinite(saved) || saved <= 0) return phase.durationSeconds;
    // The rest controls can intentionally extend the original prescription.
    return phase.phase === 'rest' ? saved : Math.min(saved, phase.durationSeconds);
  });
  const [isRunning, setIsRunning] = useState(false);
  // A session whose save did NOT commit re-opens directly on the summary
  // (`AUD-SH04-B`): the user's finished workout is restored from the durable
  // pending-save state instead of being lost, and every entered value is back in
  // the fields the summary re-computes from.
  const [isComplete, setIsComplete] = useState(resume?.alreadyFinished === true);
  // Active-time tick counter; the persisted duration is this counter for
  // resumed sessions (wall-clock would include time the app was closed) and
  // the actual start and end timestamps otherwise.
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.max(0, Math.round(resume?.elapsedSeconds ?? 0)),
  );
  // Per-phase outcome: natural timeout marks 'completed', Skip marks
  // 'skipped'. Skipped active phases are never counted as completed work.
  const [dispositions, setDispositions] = useState<Record<number, PhaseDisposition>>(() => ({
    ...(resume?.dispositions ?? {}),
  }));
  // Optional weight/reps entry keyed by sequence index of each active phase.
  const [enteredSets, setEnteredSets] = useState<Record<number, EnteredSetValues>>(() => ({
    ...(resume?.enteredSets ?? {}),
  }));
  const [notes, setNotes] = useState(resume?.notes ?? '');
  const [isSaving, setIsSaving] = useState(false);
  // Synchronous re-entry guard for the async finish path: React state updates
  // are async, so two taps in the same tick would both pass an `isSaving`
  // check and log two workouts (CG-3 defect class). tryStart() is synchronous
  // and drops the second press before any write begins.
  const finishGuardRef = useRef(createSubmitGuard());
  // The finish celebration card shows at most once per mounted session, and a
  // recovery reopen (`resume.alreadyFinished`) never replays it.
  const finishCelebrationShownRef = useRef(false);
  const [savedOutcome, setSavedOutcome] = useState<{
    newRecords: string[];
    /** True when the log committed but secondary post-commit bookkeeping
     *  (draft cleanup, reward attribution) failed — the save is still real. */
    bookkeepingFailed?: boolean;
  } | null>(null);
  // Truthful finish: a failed save keeps the session and offers a retry.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recentLoggedSets, setRecentLoggedSets] = useState<Awaited<
    ReturnType<typeof listRecentLoggedSets>
  > | null>(null);
  // History defaults always reflect the active session's unit so switching
  // units before logging keeps previous-set labels and defaults accurate.
  const previousLookup: PreviousSetLookup | null = useMemo(
    () => (recentLoggedSets ? buildPreviousSetLookup(recentLoggedSets, weightUnit) : null),
    [recentLoggedSets, weightUnit],
  );
  // Once any weight is entered or a set is completed, lock the session's
  // weight unit so recorded measurements can never be silently relabeled
  // (e.g. a 60 kg set saved as 60 lb).
  const weightUnitLocked = useMemo(
    () =>
      Object.values(enteredSets).some((entry) => entry.weight.trim().length > 0) ||
      Object.values(dispositions).some((disposition) => disposition === 'completed'),
    [dispositions, enteredSets],
  );
  const [recentSetOutcomes, setRecentSetOutcomes] = useState<
    Awaited<ReturnType<typeof listRecentWorkoutSetOutcomes>>
  >([]);
  // Wall-clock start captured on the FIRST Start press (not mount — users
  // idle before starting); null when the timer never ran. A resumed session
  // replays the draft's original start so logged duration stays truthful.
  const startedAtMsRef = useRef<number | null>(resume?.startedAtMs ?? null);
  const endedAtMsRef = useRef<number | null>(resume?.endedAtMs ?? null);

  const completeSession = useCallback(() => {
    endedAtMsRef.current ??= Date.now();
    setIsRunning(false);
    setIsComplete(true);
  }, []);

  const currentPhase: TimerPhase | undefined = sequence[currentIndex];

  // An in-session Add set grows the sequence: remap the index-keyed session
  // maps (dispositions, entered values, cursor) so every recorded phase keeps
  // pointing at the same set.
  const previousSequenceRef = useRef(sequence);
  useEffect(() => {
    const before = previousSequenceRef.current;
    if (before === sequence || before.length === 0) {
      previousSequenceRef.current = sequence;
      return;
    }
    const remap = remapPhaseIndices(before, sequence);
    if (remap.size > 0) {
      setDispositions((prev) => remapSessionMaps(prev, remap));
      setEnteredSets((prev) => remapSessionMaps(prev, remap));
      setCurrentIndex((prev) => {
        const next = remapCurrentIndex(prev, remap);
        currentIndexRef.current = next;
        return next;
      });
    }
    previousSequenceRef.current = sequence;
  }, [sequence]);

  /** Session-local Add set for the exercise at the cursor. */
  const handleAddSet = useCallback(() => {
    const exerciseIndex = currentPhase?.exerciseIndex;
    if (exerciseIndex === undefined) return;
    if (!canAddSetToExercise(baseExercises, exerciseIndex)) return;
    setAddedSets((prev) => ({ ...prev, [exerciseIndex]: (prev[exerciseIndex] ?? 0) + 1 }));
  }, [baseExercises, currentPhase?.exerciseIndex]);
  const canAddSet =
    currentPhase?.phase === 'active' &&
    canAddSetToExercise(baseExercises, currentPhase.exerciseIndex);

  const progressionRecommendation = useMemo(() => {
    if (!currentPhase || currentPhase.phase !== 'active') return null;
    const exercise = routine.exercises[currentPhase.exerciseIndex];
    if (!exercise) return null;
    const mode = exercise.progression_mode ?? 'none';
    if (mode === 'none') return null;
    const exerciseHistory = recentSetOutcomes.filter((row) =>
      currentPhase.catalogExerciseId
        ? row.catalogExerciseId === currentPhase.catalogExerciseId
        : row.catalogExerciseId === null && row.exerciseName === currentPhase.exerciseName,
    );
    const latestLogId = exerciseHistory[0]?.logId;
    const history = latestLogId
      ? exerciseHistory
          .filter((row) => row.logId === latestLogId)
          .map((row) => ({
            completed: row.completed === 1,
            weight: row.weight,
            weightUnit: row.weightUnit,
            reps: row.reps,
            durationSeconds: row.durationSeconds,
            distance: row.distance,
          }))
      : [];
    const previous = lookupPreviousSet(
      previousLookup,
      currentPhase.exerciseName,
      currentPhase.setNumber,
      currentPhase.catalogExerciseId,
    );
    return recommendProgression({
      mode,
      modality: currentPhase.modality,
      supportsExternalLoad: currentPhase.supportsExternalLoad,
      currentLoad:
        currentPhase.supportsExternalLoad === false
          ? null
          : (currentPhase.targetLoad ?? previous?.weight ?? null),
      increment: exercise.progression_increment ?? null,
      minReps: currentPhase.targetRepsMin ?? exercise.progression_min_reps ?? null,
      maxReps: currentPhase.targetRepsMax ?? exercise.progression_max_reps ?? null,
      currentDurationSeconds:
        currentPhase.targetDurationSeconds ??
        (currentPhase.modality === 'timed' || currentPhase.modality === 'cardio'
          ? currentPhase.durationSeconds
          : null),
      durationIncrementSeconds:
        currentPhase.modality === 'timed' || currentPhase.modality === 'cardio'
          ? (exercise.progression_increment ?? null)
          : null,
      latestSets: history,
    });
  }, [currentPhase, previousLookup, recentSetOutcomes, routine.exercises]);

  const timerNotificationIdRef = useRef<string | null>(null);

  // Best-effort native wake lock for the active workout. The tag is released
  // on every transition away from an active session and on unmount; web uses
  // the browser wake-lock implementation when available and otherwise no-ops.
  useEffect(() => {
    if (isRunning && !isComplete) {
      void activateKeepAwakeAsync('superhabits-workout-session').catch(() => {});
    } else {
      void deactivateKeepAwake('superhabits-workout-session').catch(() => {});
    }
    return () => {
      void deactivateKeepAwake('superhabits-workout-session').catch(() => {});
    };
  }, [isRunning, isComplete]);

  // When a rest phase is running, schedule the existing timer-end notification
  // seam. Native platforms may deliver it while backgrounded; web returns a
  // truthful no-op rather than pretending browser notifications are active.
  useEffect(() => {
    let cancelled = false;
    const previousId = timerNotificationIdRef.current;
    timerNotificationIdRef.current = null;
    if (previousId) void cancelScheduledNotification(previousId);
    if (!isRunning || isComplete || currentPhase?.phase !== 'rest') return;
    void scheduleTimerEndNotification(
      Math.max(1, Math.round(remainingRef.current)),
      'Rest complete',
      `Next: ${sequence[currentIndex + 1]?.exerciseName ?? routine.name}`,
      'workout-rest-timer-complete',
    ).then((id) => {
      if (!cancelled) timerNotificationIdRef.current = id;
      else if (id) void cancelScheduledNotification(id);
    });
    return () => {
      cancelled = true;
      const id = timerNotificationIdRef.current;
      timerNotificationIdRef.current = null;
      if (id) void cancelScheduledNotification(id);
    };
  }, [currentIndex, currentPhase?.phase, isComplete, isRunning, routine.name, sequence]);

  const currentIndexRef = useRef(currentIndex);
  useEffect(() => {
    currentIndexRef.current = currentIndex;
  });

  const elapsedSecondsRef = useRef(elapsedSeconds);
  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds;
  });

  const enteredSetsRef = useRef(enteredSets);
  useEffect(() => {
    enteredSetsRef.current = enteredSets;
  });

  const dispositionsRef = useRef(dispositions);
  useEffect(() => {
    dispositionsRef.current = dispositions;
  });

  const remainingRef = useRef(remaining);
  useEffect(() => {
    remainingRef.current = remaining;
  });

  // Draft persistence: written on Start, measurement edits, and every phase
  // transition so an app restart can offer to resume; cleared on
  // finish/abandon/discard. Timer ticks do not write a row every second.
  // Writes are async and best-effort, so a clear generation counter keeps a
  // late-resolving write from resurrecting a draft that was cleared while
  // that write was in flight.
  const draftClearGenerationRef = useRef(0);
  const persistDraft = useCallback(
    (phaseIndex: number): Promise<void> => {
      const startedAtMs = startedAtMsRef.current;
      if (startedAtMs === null) return Promise.resolve();
      const clearGenerationAtWrite = draftClearGenerationRef.current;
      // JSON keys are strings; the normalizer keeps only valid entries.
      const draftDispositions = Object.fromEntries(
        Object.entries(dispositionsRef.current).map(([index, disposition]) => [
          String(index),
          disposition,
        ]),
      );
      const draftEnteredSets = Object.fromEntries(
        Object.entries(enteredSetsRef.current).map(([index, values]) => [String(index), values]),
      );
      const draftAddedSets = Object.fromEntries(
        Object.entries(addedSets).map(([index, count]) => [String(index), count]),
      );
      return saveWorkoutSessionDraft({
        routineId: routine.id,
        routineSnapshot: routine,
        notes,
        effortScale,
        startedAtIso: new Date(startedAtMs).toISOString(),
        phaseIndex,
        // The unit the user is typing in right now: a resume replays the digits
        // in exactly that unit, whatever the preference has become since.
        weightUnit,
        elapsedAdjustSeconds: elapsedSecondsRef.current,
        ...(Object.keys(draftDispositions).length > 0 ? { dispositions: draftDispositions } : {}),
        ...(Object.keys(draftEnteredSets).length > 0 ? { enteredSets: draftEnteredSets } : {}),
        remainingSeconds: remainingRef.current,
        ...(Object.keys(draftAddedSets).length > 0 ? { addedSets: draftAddedSets } : {}),
      })
        .catch(() => {
          // Best-effort: the live session never depends on the draft. The
          // resolved promise still gates the Start readiness contract — a
          // failed write is surfaced as "not durable", not as a hang.
        })
        .then(() => {
          // A clear happened while this write was in flight: the clear is
          // the newer act, so re-assert it instead of leaving a resurrected
          // draft behind.
          if (draftClearGenerationRef.current !== clearGenerationAtWrite) {
            void clearWorkoutSessionDraft({
              routineId: routine.id,
              startedAtIso: new Date(startedAtMs).toISOString(),
            }).catch(() => {});
          }
        });
    },
    [routine, addedSets, notes, effortScale, weightUnit],
  );

  const clearDraft = useCallback(() => {
    // Bump the clear generation so a draft write already in flight cannot
    // resurrect the draft after this clear lands (the write re-asserts the
    // delete below).
    draftClearGenerationRef.current += 1;
    const startedAtMs = startedAtMsRef.current;
    if (startedAtMs === null) return;
    void clearWorkoutSessionDraft({
      routineId: routine.id,
      startedAtIso: new Date(startedAtMs).toISOString(),
    }).catch(() => {
      // A stale draft only offers a resume that re-validates the routine.
    });
  }, [routine.id]);

  // Keep the draft's phase cursor in step with every transition once the
  // timer has started (no-op before Start; harmless rewrite on resume mount).
  useEffect(() => {
    if (startedAtMsRef.current === null) return;
    void persistDraft(currentIndex);
  }, [currentIndex, persistDraft]);

  // Seed the entry fields for a newly-current active phase from the most
  // recent recorded values for that exercise (exact set number first).
  useEffect(() => {
    const phase = sequence[currentIndex];
    if (!phase || phase.phase !== 'active') return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnteredSets((prev) => {
      if (prev[currentIndex]) return prev;
      const prior = lookupPreviousSet(
        previousLookup,
        phase.exerciseName,
        phase.setNumber,
        phase.catalogExerciseId,
      );
      if (!prior) return prev;
      return {
        ...prev,
        [currentIndex]: {
          weight: phase.supportsExternalLoad === false ? '' : String(prior.weight),
          reps: String(prior.reps),
        },
      };
    });
  }, [currentIndex, sequence, previousLookup]);

  // --- Live PR feedback -----------------------------------------------------
  // History per exercise is fetched once per session and cached; each
  // completed set is compared against prior sessions plus earlier sets of
  // this session so only genuine improvements are celebrated.

  const celebrationDurationMs = useMotionDuration('celebration');
  const [prNotice, setPrNotice] = useState<{ exerciseName: string; estimated1RM: number } | null>(
    null,
  );
  const prNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prHistoryCacheRef = useRef<Map<string, LoggedSet[]>>(new Map());
  const sessionWeightedSetsRef = useRef<LoggedSet[]>([]);
  // Stable across renders without touching `.current` during render.
  const [prNoticeOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!prNotice) {
      prNoticeOpacity.setValue(0);
      return;
    }
    if (celebrationDurationMs === 0) {
      prNoticeOpacity.setValue(1);
      return;
    }
    Animated.timing(prNoticeOpacity, {
      toValue: 1,
      duration: celebrationDurationMs,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [prNotice, celebrationDurationMs, prNoticeOpacity]);

  useEffect(() => {
    return () => {
      if (prNoticeTimerRef.current) clearTimeout(prNoticeTimerRef.current);
    };
  }, []);

  const showPrNotice = useCallback((exerciseName: string, estimated1RM: number) => {
    if (prNoticeTimerRef.current) clearTimeout(prNoticeTimerRef.current);
    setPrNotice({ exerciseName, estimated1RM });
    prNoticeTimerRef.current = setTimeout(() => setPrNotice(null), PR_NOTICE_VISIBLE_MS);
  }, []);

  const dismissPrNotice = useCallback(() => {
    if (prNoticeTimerRef.current) {
      clearTimeout(prNoticeTimerRef.current);
      prNoticeTimerRef.current = null;
    }
    setPrNotice(null);
  }, []);

  const flagPersonalRecordForSet = useCallback(
    async (index: number) => {
      const phase = sequence[index];
      if (!phase || phase.phase !== 'active') return;
      const entered = enteredSetsRef.current[index];
      const weight = parseOptionalMeasurement(entered?.weight);
      const reps = parseOptionalMeasurement(entered?.reps);
      if (weight === null || reps === null || weight <= 0 || reps <= 0) return;

      let history = prHistoryCacheRef.current.get(phase.exerciseName);
      if (!history) {
        try {
          history = await listLoggedSetsForExerciseNames(
            [phase.exerciseName],
            phase.catalogExerciseId ? [phase.catalogExerciseId] : [],
          );
        } catch {
          history = [];
        }
        prHistoryCacheRef.current.set(phase.exerciseName, history);
      }

      const records = findNewPersonalRecords(
        [
          {
            exerciseName: phase.exerciseName,
            catalogExerciseId: phase.catalogExerciseId,
            weight,
            weightUnit,
            reps,
          },
        ],
        [...history, ...sessionWeightedSetsRef.current],
        weightUnit,
      );
      sessionWeightedSetsRef.current.push({
        exerciseName: phase.exerciseName,
        catalogExerciseId: phase.catalogExerciseId,
        weight,
        weightUnit,
        reps,
      });
      if (records.length === 0) return;
      showPrNotice(phase.exerciseName, estimate1RM(weight, reps));
    },
    [sequence, showPrNotice, weightUnit],
  );

  // Fire the live PR check when the cursor advances past a naturally
  // completed active phase (Skip marks 'skipped' before advancing).
  const lastAdvancedFromRef = useRef<number | null>(null);
  useEffect(() => {
    const from = lastAdvancedFromRef.current;
    lastAdvancedFromRef.current = currentIndex;
    if (from === null || currentIndex !== from + 1) return;
    if (dispositions[from] === 'skipped') return;
    void flagPersonalRecordForSet(from);
  }, [currentIndex, dispositions, flagPersonalRecordForSet]);

  // Reaching the summary converts the resumable DRAFT into a durable
  // PENDING-SAVE recovery state (AUD-SH04-A/B).
  //
  // ORDERING IS THE CONTRACT. `AUD-SH04-B` caught the first attempt at this:
  // the pending-save write was fired without awaiting, its rejection was
  // swallowed by `.catch()`, and `clearDraft()` then ran unconditionally — so a
  // failed write plus the cleared draft left the device with NEITHER durable
  // recovery record. The transition must be acknowledged before the old record
  // is retired: write first, clear only on a reported success, and otherwise
  // keep the draft exactly as it is.
  useEffect(() => {
    if (!isComplete) return;
    const startedAtMs = startedAtMsRef.current;
    if (startedAtMs === null) return;
    const endedAtMs = endedAtMsRef.current;
    let cancelled = false;
    const preserveRecovery = async () => {
      const pendingDispositions = Object.fromEntries(
        Object.entries(dispositionsRef.current).map(([index, disposition]) => [
          String(index),
          disposition,
        ]),
      );
      const pendingEnteredSets = Object.fromEntries(
        Object.entries(enteredSetsRef.current).map(([index, values]) => [String(index), values]),
      );
      const pendingAddedSets = Object.fromEntries(
        Object.entries(addedSets).map(([index, count]) => [String(index), count]),
      );
      try {
        await saveWorkoutPendingSave({
          routineId: routine.id,
          // Retain the complete performed structure. Names alone cannot map
          // positional measurements after same-name exercises are reordered.
          routineName: routine.name,
          routineSnapshot: routine,
          notes,
          effortScale,
          // The unit the measurements were typed in rides the recovery payload.
          weightUnit,
          exerciseNames: sequence.map((phase) => phase.exerciseName),
          startedAtIso: new Date(startedAtMs).toISOString(),
          ...(endedAtMs === null ? {} : { endedAtIso: new Date(endedAtMs).toISOString() }),
          phaseIndex: currentIndexRef.current,
          elapsedSeconds: Math.max(0, elapsedSecondsRef.current),
          enteredSets: pendingEnteredSets,
          dispositions: pendingDispositions,
          ...(Object.keys(pendingAddedSets).length > 0 ? { addedSets: pendingAddedSets } : {}),
        });
      } catch {
        // The recovery payload could NOT be written. Keep the resumable draft:
        // retiring it here is exactly the audited data loss.
        return;
      }
      if (cancelled) return;
      // Acknowledged replacement: the durable recovery state now exists, so the
      // draft has no phase left to continue and may be retired.
      clearDraft();
    };
    void preserveRecovery();
    return () => {
      cancelled = true;
    };
  }, [isComplete, clearDraft, routine, sequence, addedSets, notes, effortScale, weightUnit]);

  const updateEnteredValues = (index: number, patch: Partial<EnteredSetValues>) => {
    setEnteredSets((prev) => {
      const current = prev[index] ?? { weight: '', reps: '' };
      return { ...prev, [index]: { ...current, ...patch } };
    });
  };

  // Measurements are user-authored session state. Persist them after the
  // render settles so a background kill does not discard the last edit, while
  // avoiding a database write on every countdown tick.
  useEffect(() => {
    if (startedAtMsRef.current === null || isComplete) return;
    const id = setTimeout(() => {
      void persistDraft(currentIndexRef.current);
    }, 250);
    return () => clearTimeout(id);
  }, [enteredSets, isComplete, persistDraft]);

  useEffect(() => {
    if (!isRunning || isComplete) return;
    // RA-WRK-03: track wall-clock elapsed delta instead of 1-second tick counts
    // so backgrounding/tab-throttling resyncs accurately on visibility/AppState.
    let lastWallMs = Date.now();
    const advanceByWallClock = () => {
      const now = Date.now();
      const deltaSeconds = Math.floor((now - lastWallMs) / 1000);
      if (deltaSeconds <= 0) {
        if (now < lastWallMs) lastWallMs = now;
        return;
      }
      lastWallMs += deltaSeconds * 1000;
      setElapsedSeconds((e) => e + deltaSeconds);
      // Advance countdown by wall-clock delta (capped to avoid runaway loops).
      const steps = Math.min(deltaSeconds, 3600);
      for (let i = 0; i < steps; i++) {
        let stopped = false;
        tickCountdown({
          remaining: remainingRef,
          setRemaining,
          getCurrentIndex: () => currentIndexRef.current,
          getSequence: () => sequence,
          onPhaseExpired: (outcome) => {
            const finishedIndex = outcome.finishedIndex;
            if (outcome.kind === 'pause-at-zero') {
              setIsRunning(false);
              stopped = true;
              return;
            }
            const autoDurationSeconds = outcome.autoEnterDurationSeconds;
            if (autoDurationSeconds !== undefined) {
              setEnteredSets((values) => {
                const entered = values[finishedIndex];
                if (parseOptionalMeasurement(entered?.duration) !== null) return values;
                return {
                  ...values,
                  [finishedIndex]: {
                    ...(entered ?? { weight: '', reps: '' }),
                    duration: String(autoDurationSeconds),
                  },
                };
              });
            }
            setDispositions((d) => ({ ...d, [finishedIndex]: 'completed' }));
            if (outcome.kind === 'finish-session') {
              completeSession();
              stopped = true;
              return;
            }
            setCurrentIndex(outcome.nextIndex);
            currentIndexRef.current = outcome.nextIndex;
          },
        });
        if (stopped) break;
      }
    };

    const id = setInterval(advanceByWallClock, 1000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') advanceByWallClock();
    });
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        advanceByWallClock();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      clearInterval(id);
      appStateSub.remove();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [isRunning, isComplete, sequence, completeSession]);

  const handleStart = () => {
    if (startedAtMsRef.current === null) startedAtMsRef.current = Date.now();
    // Durability readiness contract: the running state (which is what makes
    // the session resumable after a reload) is presented only after the
    // resume draft has been written. A reload that lands before this write
    // commits used to destroy the session record while the UI already
    // promised it was in progress — the exact durability defect exercised by
    // e2e/workout-gym-v2.spec.ts ("resumes an interrupted guided session").
    // Failed writes stay best-effort (session starts anyway) but the user's
    // measurements are re-persisted on every later edit/transition.
    void persistDraft(currentIndexRef.current).finally(() => {
      setIsRunning(true);
    });
  };

  const phaseRunsOnTimer = (phase: TimerPhase | undefined): boolean =>
    phase?.phase === 'rest' ||
    phase?.modality === undefined ||
    phase?.modality === 'timed' ||
    phase?.modality === 'cardio';

  const advanceFromCurrent = (disposition: PhaseDisposition) => {
    const finishedIndex = currentIndexRef.current;
    setDispositions((d) => ({ ...d, [finishedIndex]: disposition }));
    let nextIndex = finishedIndex + 1;
    // Defensive: zero-duration rests are omitted at build time (0 = no rest),
    // so this only guards legacy sequences that still contain one.
    while (nextIndex < sequence.length) {
      const phase = sequence[nextIndex];
      if (phase.phase !== 'rest' || phase.durationSeconds > 0) break;
      nextIndex += 1;
    }
    if (nextIndex >= sequence.length) {
      completeSession();
      return;
    }
    setCurrentIndex(nextIndex);
    currentIndexRef.current = nextIndex;
    setRemaining(sequence[nextIndex].durationSeconds);
    remainingRef.current = sequence[nextIndex].durationSeconds;
    setIsRunning(phaseRunsOnTimer(sequence[nextIndex]));
  };

  const handleSkip = () => {
    advanceFromCurrent('skipped');
  };

  const handleCompleteSet = () => {
    if (currentPhase?.phase !== 'active') return;
    if (startedAtMsRef.current === null) startedAtMsRef.current = Date.now();
    if (currentPhase.modality === 'timed' || currentPhase.modality === 'cardio') {
      const existingDuration = parseOptionalMeasurement(
        enteredSetsRef.current[currentIndexRef.current]?.duration,
      );
      if (existingDuration === null) {
        const elapsedInPhase = isRunning
          ? Math.max(0, currentPhase.durationSeconds - remainingRef.current)
          : 0;
        if (elapsedInPhase <= 0) return;
        setEnteredSets((values) => ({
          ...values,
          [currentIndexRef.current]: {
            ...(values[currentIndexRef.current] ?? { weight: '', reps: '' }),
            duration: String(Math.round(elapsedInPhase)),
          },
        }));
      }
    }
    advanceFromCurrent('completed');
  };

  /**
   * Persist the durable pending-save recovery state (`AUD-SH04-B`).
   *
   * Called BEFORE every save attempt and again on failure, so the recovery
   * payload is never older than the summary the user is looking at. A failed or
   * skipped save therefore retains every entered value through a restart.
   *
   * @param lastError optional user-facing failure reason to record
   */
  const persistPendingSave = useCallback(
    async (lastError?: string) => {
      const startedAtMs = startedAtMsRef.current;
      if (startedAtMs === null) return;
      const endedAtMs = endedAtMsRef.current;
      await saveWorkoutPendingSave({
        routineId: routine.id,
        // `AUD-SH09-A` (review finding 2): the performed identity snapshot.
        routineName: routine.name,
        routineSnapshot: routine,
        notes,
        effortScale,
        // The unit the measurements were typed in rides the recovery payload.
        weightUnit,
        exerciseNames: sequence.map((phase) => phase.exerciseName),
        startedAtIso: new Date(startedAtMs).toISOString(),
        ...(endedAtMs === null ? {} : { endedAtIso: new Date(endedAtMs).toISOString() }),
        // The live cursor, so a reopened summary re-collects every exercise the
        // user actually completed (AUD-SH04-A).
        phaseIndex: currentIndexRef.current,
        elapsedSeconds: Math.max(0, elapsedSecondsRef.current),
        enteredSets: Object.fromEntries(
          Object.entries(enteredSetsRef.current).map(([index, values]) => [String(index), values]),
        ),
        dispositions: Object.fromEntries(
          Object.entries(dispositionsRef.current).map(([index, disposition]) => [
            String(index),
            disposition,
          ]),
        ),
        ...(Object.keys(addedSets).length > 0 ? { addedSets } : {}),
        ...(lastError ? { lastError } : {}),
      });
    },
    [routine, sequence, addedSets, notes, effortScale, weightUnit],
  );

  const handleFinish = async () => {
    if (!finishGuardRef.current.tryStart()) return;
    setIsRunning(false);
    setIsSaving(true);
    const releaseRewardClaim = claimAction('workout');
    try {
      const endedAtMs = (endedAtMsRef.current ??= Date.now());
      const startedAtMs = startedAtMsRef.current;
      // Re-assert the recovery payload before the write so a stale or missing
      // pending state cannot cost the user their summary.
      await persistPendingSave();
      const records = collectSessionSetRecords(
        sequence,
        currentIndex,
        dispositions,
        enteredSets,
        effortScale,
      );
      const summary = summarizeCompletedSets(sequence, currentIndex, dispositions);

      // Compare against PRIOR sessions only — queried before this log is
      // inserted, so the current session is excluded by construction.
      const weightedRecords = records.filter(
        (r): r is typeof r & { weight: number; reps: number } =>
          r.completed && r.weight !== null && r.reps !== null,
      );
      let newRecords: string[] = [];
      if (weightedRecords.length > 0) {
        const names = Array.from(new Set(weightedRecords.map((r) => r.exerciseName)));
        const catalogExerciseIds = Array.from(
          new Set(
            weightedRecords
              .map((r) => r.catalogExerciseId)
              .filter((id): id is string => Boolean(id)),
          ),
        );
        const historySets = await listLoggedSetsForExerciseNames(names, catalogExerciseIds);
        const sessionSets: LoggedSet[] = weightedRecords.map((r) => ({
          exerciseName: r.exerciseName,
          catalogExerciseId: r.catalogExerciseId,
          modality: r.modality,
          weight: r.weight,
          weightUnit,
          reps: r.reps,
        }));
        newRecords = findNewPersonalRecords(sessionSets, historySets, weightUnit);
      }

      const logResult = await logWorkoutSession({
        routineId: routine.id,
        notes: notes.trim() ? notes.trim() : undefined,
        exercises: buildSessionLogExercises(routine, summary, records, weightUnit),
        startedAt: startedAtMs !== null ? new Date(startedAtMs).toISOString() : null,
        endedAt: new Date(endedAtMs).toISOString(),
        // Resumed sessions log active time, not wall-clock: the gap between the
        // original start and the restart must not count as workout minutes.
        ...(resume ? { activeDurationSeconds: Math.max(0, elapsedSecondsRef.current) } : {}),
      });

      // The durable commit decides saved-vs-not-saved: `logWorkoutSession`
      // can return `skipped` WITHOUT throwing (e.g. its routine was
      // soft-deleted mid-session), so success requires BOTH an applied
      // status and the committed log id. Anything else fails closed.
      const save = resolveSessionSave(logResult);
      if (save.saved && save.logId) {
        // Post-commit bookkeeping is secondary: the workout is already
        // durable, so a failure here must not rewrite a committed save into
        // a false "not saved" and must never invite a second insert.
        let bookkeepingFailed = false;
        try {
          clearDraft();
          // AUD-SH04-C: only a COMMITTED log clears the recovery state. A kill
          // between the log commit and this line leaves the pending-save state
          // intact, so the next mount reconciles against the committed log
          // instead of inventing a duplicate (see the resume path).
          if (startedAtMs !== null) {
            await clearWorkoutPendingSave({
              routineId: routine.id,
              startedAtIso: new Date(startedAtMs).toISOString(),
            });
          }
          // Reward after the log is durable, attributed to THIS log id:
          // without it the award would fall back to the oldest unrewarded
          // log instead.
          recordAction('workout', save.logId);
        } catch {
          bookkeepingFailed = true;
        }
        setSaveError(null);
        setSavedOutcome({ newRecords, bookkeepingFailed });
        // P16 finish celebration ("Finish → PR/milestone celebration card
        // (trophy hero icon, no emoji)"): the trophy card rides the existing
        // celebration overlay at the durable finish, once per session. The
        // summary state above is already committed to React before the card is
        // queued, so the celebration never delays the saved view.
        const finishCelebration = buildWorkoutFinishCelebration({
          reopenedFinishedSession: resume?.alreadyFinished === true,
          newRecords,
          totalSets: computeSessionTotalSets(summary),
          durationText: formatWorkoutTime(Math.max(0, elapsedSecondsRef.current)),
        });
        if (finishCelebration && !finishCelebrationShownRef.current) {
          finishCelebrationShownRef.current = true;
          celebrate(finishCelebration);
        }
      } else {
        // Not saved: the session and every entered value stay exactly as they
        // are, and the durable recovery state records the real cause so an
        // honest message survives a restart.
        setSavedOutcome(null);
        setSaveError(save.message);
        await persistPendingSave(save.message ?? undefined);
      }
    } catch {
      // Truthful failure: the session stays and the recovery payload is
      // re-persisted, so the user can retry — even after a restart.
      setSaveError('This workout could not be saved. Your progress is still here — try again.');
      await persistPendingSave(
        'This workout could not be saved. Your progress is still here — try again.',
      ).catch(() => {
        // Keep the live summary and any earlier durable draft when storage is unavailable.
      });
    } finally {
      releaseRewardClaim();
      finishGuardRef.current.finish();
      setIsSaving(false);
    }
  };

  const handleAdjustRemaining = (delta: number) => {
    const next = Math.max(1, remainingRef.current + delta);
    // One computed value for BOTH ref and state: the draft checkpoint below
    // reads `remainingRef`, so they must never disagree.
    remainingRef.current = next;
    setRemaining(() => next);
    // Rest extension is user-authored session state (like a measurement edit),
    // so it is checkpointed IMMEDIATELY. Before this, an adjustment lived only
    // in React state until the next phase transition: a reload (or a
    // background kill) right after tapping "+15s" restored the prescribed rest
    // length and silently dropped the extension.
    void persistDraft(currentIndexRef.current);
  };

  const handleFinishEarly = () => {
    // "Finish" ends the session before the last prescribed set. The set the
    // cursor sits on was NOT performed, so it must not be counted: the
    // collectors (`summarizeCompletedSets` / `collectSessionSetRecords`) walk
    // phases UP TO the cursor and treat a MISSING disposition as completed, so
    // an early Finish without a boundary would report the untouched set as
    // done — including a timed/cardio set fabricating its full duration.
    //
    // The boundary is recorded as the phase's own explicit `skipped` outcome
    // (an existing, already-persisted concept), so the summary, the logged
    // sets and the durable pending-save recovery payload all exclude it by
    // exactly the same rule. Phases beyond the cursor are already out of
    // range, and a phase that already carries an outcome is never overwritten.
    const index = currentIndexRef.current;
    const phase = sequence[index];
    if (phase?.phase === 'active' && dispositionsRef.current[index] === undefined) {
      setDispositions((d) => ({ ...d, [index]: 'skipped' }));
    }
    completeSession();
  };

  const handleCancel = async () => {
    // Leaving keeps the draft: the landing offers a dominant Resume. Nothing
    // is logged, and discarding is the landing's separate confirmed path.
    // The shared confirmation primitive renders real buttons on web and
    // native, so the paired actions always exist.
    const leave = await confirm({
      title: 'Leave workout?',
      message:
        'Your entered sets are saved as a draft you can resume from the Workout tab. Nothing is logged until you finish.',
      confirmLabel: 'Leave',
      cancelLabel: 'Keep going',
    });
    if (!leave) return;
    setIsRunning(false);
    if (isComplete) {
      try {
        await persistPendingSave();
      } catch {
        setSaveError(
          'Your finished workout could not be kept for recovery. Stay here and try again.',
        );
        return;
      }
    } else {
      void persistDraft(currentIndexRef.current);
    }
    onCancel();
  };

  const finishProgress = buildSessionProgress(sequence, dispositions, currentIndex);
  const skippedCount = finishProgress.skippedSets;

  if (isComplete && savedOutcome) {
    const summary = summarizeCompletedSets(sequence, currentIndex, dispositions);
    const totalSets = computeSessionTotalSets(summary);
    const totalVolume = computeSessionTotalVolume(
      collectSessionSetRecords(sequence, currentIndex, dispositions, enteredSets, effortScale).map(
        (r) => ({ ...r, weightUnit }),
      ),
      weightUnit,
    );
    return (
      <WorkspacePage
        title="Workout"
        subtitle="Session complete."
        moduleTag="Workspace / Workout"
        moduleAccentColor={MODULE_TILES.workout.tile}
        scroll
      >
        <View className="gap-4">
          <HeroPanel
            backgroundColor={MODULE_TILES.workout.tile}
            inkColor={MODULE_TILES.workout.ink}
            eyebrow="Session logged"
            artwork={<ModuleArt kind="workout" size={72} />}
            footer={
              <Button
                label="Done"
                onPress={onFinish}
                color={MODULE_TILES.workout.ink}
                size="lg"
                fullWidth
              />
            }
          >
            <View className="gap-1">
              <Text variant="titleLg" style={{ color: MODULE_TILES.workout.ink }}>
                Workout saved
              </Text>
              <Text variant="bodyMd" style={{ color: MODULE_TILES.workout.ink, opacity: 0.85 }}>
                {routine.name} is in your history.
              </Text>
            </View>
          </HeroPanel>

          <Card accentColor={WORKOUT_COLOR}>
            <MetricTrio
              items={[
                { id: 'duration', value: formatWorkoutTime(elapsedSeconds), label: 'Duration' },
                { id: 'sets', value: totalSets, label: 'Sets done' },
                { id: 'exercises', value: summary.length, label: 'Exercises' },
              ]}
            />
            <View
              className="mt-3 flex-row items-center justify-between rounded-xl border px-3 py-2.5"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
            >
              <Text variant="caption" tone="muted">
                Volume ({weightUnit})
              </Text>
              <Text
                className="text-base font-bold"
                style={{ color: tokens.text, fontVariant: ['tabular-nums'] }}
              >
                {formatMetricNumber(totalVolume)}
              </Text>
            </View>
            {finishProgress.skippedSets > 0 ? (
              <Text className="mt-3 text-sm" style={{ color: tokens.textMuted }}>
                {finishProgress.skippedSets} set{finishProgress.skippedSets === 1 ? '' : 's'}{' '}
                skipped
              </Text>
            ) : null}
            {savedOutcome.bookkeepingFailed ? (
              <Text
                className="mt-3 text-sm"
                style={{ color: tokens.textMuted }}
                accessibilityLiveRegion="polite"
              >
                Your workout is saved. Some cleanup after saving didn&apos;t finish — nothing more
                is needed.
              </Text>
            ) : null}
            {savedOutcome.newRecords.length > 0 ? (
              <View
                className="mt-3 w-full rounded-2xl border px-4 py-3"
                style={{
                  borderColor: `${WORKOUT_COLOR}44`,
                  backgroundColor: `${WORKOUT_COLOR}16`,
                }}
              >
                <Text
                  className="text-sm font-semibold"
                  style={{ color: sectionAccents.workout.text }}
                >
                  New personal records
                </Text>
                {savedOutcome.newRecords.map((name) => (
                  <Text key={name} className="mt-1 text-sm" style={{ color: tokens.text }}>
                    {name}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>
        </View>
      </WorkspacePage>
    );
  }

  if (isComplete) {
    const summary = summarizeCompletedSets(sequence, currentIndex, dispositions);
    const totalSets = computeSessionTotalSets(summary);
    const totalVolume = computeSessionTotalVolume(
      collectSessionSetRecords(sequence, currentIndex, dispositions, enteredSets, effortScale).map(
        (r) => ({ ...r, weightUnit }),
      ),
      weightUnit,
    );
    return (
      <WorkspacePage
        title="Workout"
        subtitle="Review and save your session."
        moduleTag="Workspace / Workout"
        moduleAccentColor={MODULE_TILES.workout.tile}
        scroll
      >
        <View className="gap-4">
          <HeroPanel
            backgroundColor={MODULE_TILES.workout.tile}
            inkColor={MODULE_TILES.workout.ink}
            eyebrow={routine.name}
            artwork={<ModuleArt kind="workout" size={72} />}
          >
            <View className="gap-1">
              <Text variant="titleLg" style={{ color: MODULE_TILES.workout.ink }}>
                Workout complete!
              </Text>
              <Text variant="bodyMd" style={{ color: MODULE_TILES.workout.ink, opacity: 0.85 }}>
                {routine.name} is done. Save this session to update your history.
              </Text>
            </View>
          </HeroPanel>

          <Card accentColor={WORKOUT_COLOR}>
            <View className="gap-4">
              <MetricTrio
                items={[
                  { id: 'duration', value: formatWorkoutTime(elapsedSeconds), label: 'Duration' },
                  { id: 'sets', value: totalSets, label: 'Sets done' },
                  { id: 'exercises', value: summary.length, label: 'Exercises' },
                ]}
              />
              <View
                className="flex-row items-center justify-between rounded-xl border px-3 py-2.5"
                style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
              >
                <Text variant="caption" tone="muted">
                  Volume ({weightUnit})
                </Text>
                <Text
                  className="text-base font-bold"
                  style={{ color: tokens.text, fontVariant: ['tabular-nums'] }}
                >
                  {formatMetricNumber(totalVolume)}
                </Text>
              </View>
              {skippedCount > 0 ? (
                <Text className="text-sm" style={{ color: tokens.textMuted }}>
                  {skippedCount} set{skippedCount === 1 ? '' : 's'} skipped
                </Text>
              ) : null}
              {saveError ? (
                <View
                  className="w-full rounded-2xl border px-4 py-3"
                  style={{
                    borderColor: `${tokens.dangerSolid}55`,
                    backgroundColor: `${tokens.dangerSolid}12`,
                  }}
                  accessibilityLiveRegion="polite"
                >
                  <Text className="text-sm font-semibold" style={{ color: tokens.dangerText }}>
                    Not saved
                  </Text>
                  <Text className="mt-1 text-sm" style={{ color: tokens.text }}>
                    {saveError}
                  </Text>
                </View>
              ) : null}
              <TextField
                label="Notes (optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder="How did it go?"
              />
              <Button
                label={isSaving ? 'Saving…' : saveError ? 'Try saving again' : 'Save and finish'}
                onPress={() => {
                  setSaveError(null);
                  void handleFinish();
                }}
                color={WORKOUT_COLOR}
                loading={isSaving}
                size="lg"
                fullWidth
              />
            </View>
          </Card>
        </View>
      </WorkspacePage>
    );
  }

  if (!currentPhase || sequence.length === 0) {
    return (
      <WorkspacePage
        title="Workout"
        subtitle={routine.name}
        moduleTag="Workspace / Workout"
        moduleAccentColor={MODULE_TILES.workout.tile}
        scroll
      >
        <ScreenSection className="flex-1 justify-center">
          <EmptyStateCard
            accentColor={WORKOUT_COLOR}
            title="No exercises in this routine"
            description="Add at least one exercise before starting the workout timer."
            icon={<WorkoutIcon size={48} bright={WORKOUT_COLOR} lip={WORKOUT_COLOR} />}
          />
        </ScreenSection>
        <ScreenSection className="mb-0">
          <Button label="Back" variant="ghost" onPress={onCancel} />
        </ScreenSection>
      </WorkspacePage>
    );
  }

  const isActive = currentPhase.phase === 'active';
  // The set-logging-first view model: accurate progress plus one row per
  // prescribed set of the current exercise. The engine cursor still decides
  // which row is actionable — completed and skipped rows are read-only.
  const sessionProgress = buildSessionProgress(sequence, dispositions, currentIndex);
  const setRows = buildExerciseSetRows(
    sequence,
    currentPhase.exerciseIndex,
    dispositions,
    enteredSets,
    currentIndex,
    previousLookup,
  );
  const actionableRow = setRows.find((row) => row.state === 'current') ?? null;
  const nextActivePhase = sequence
    .slice(currentIndex + 1)
    .find((phase) => phase.phase === 'active');
  const previousRestPhase = sequence
    .slice(0, currentIndex)
    .reverse()
    .find((phase) => phase.phase === 'rest');
  void previousRestPhase;

  // The modality readouts below describe the actionable set while one exists,
  // and the upcoming set while resting, so the table never shows stale context.
  const descriptorPhase = actionableRow?.phase ?? nextActivePhase ?? currentPhase;
  const isLegacyFreeText = descriptorPhase.modality === undefined;
  const isLoadBased =
    isLegacyFreeText ||
    descriptorPhase.modality === 'weighted_strength' ||
    descriptorPhase.modality === 'bodyweight';
  const isCardio = descriptorPhase.modality === 'cardio';
  const allowsExternalLoad = descriptorPhase.supportsExternalLoad !== false;
  const targetText = isLoadBased
    ? [
        descriptorPhase.targetLoad != null
          ? `target ${descriptorPhase.targetLoad} ${weightUnit}`
          : null,
        descriptorPhase.targetRepsMin != null || descriptorPhase.targetRepsMax != null
          ? `${descriptorPhase.targetRepsMin ?? descriptorPhase.targetRepsMax}–${descriptorPhase.targetRepsMax ?? descriptorPhase.targetRepsMin} reps`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : isCardio
      ? [
          `target ${formatWorkoutTime(descriptorPhase.durationSeconds)}`,
          descriptorPhase.targetDistance != null
            ? `${descriptorPhase.targetDistance} distance`
            : null,
          descriptorPhase.targetPace != null ? `${descriptorPhase.targetPace} pace` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : `target ${formatWorkoutTime(descriptorPhase.durationSeconds)}`;
  const progressionGuidance = progressionRecommendation ? (
    <View
      className="mt-3 rounded-xl border px-3 py-2"
      style={{
        borderColor: `${WORKOUT_COLOR}55`,
        backgroundColor: `${WORKOUT_COLOR}12`,
      }}
    >
      <Text className="text-xs font-semibold" style={{ color: WORKOUT_COLOR }}>
        Progression guidance
      </Text>
      <Text className="mt-1 text-xs" style={{ color: tokens.text }}>
        {progressionRecommendation.explanation}
      </Text>
    </View>
  ) : null;

  /** Per-modality inputs for the actionable set row. */
  const renderSetInputs = (row: SetRow) => {
    const phase = row.phase;
    const rowIsBodyweight = phase.modality === 'bodyweight';
    const rowAllowsExternalLoad = phase.supportsExternalLoad !== false;
    const rowIsLoadBased =
      phase.modality === undefined ||
      phase.modality === 'weighted_strength' ||
      phase.modality === 'bodyweight';
    const rowIsCardio = phase.modality === 'cardio';
    if (rowIsLoadBased) {
      // Stacked, not side-by-side: the load column and the reps stepper share
      // the set row's ~196px input column at 360/375/390, and a 40+8+field+8+40
      // stepper cannot share it with a second field without pushing its own
      // controls outside the exercise card. Stacking gives each control the
      // full column width, so the field, the − / + faces and the completion
      // node all stay inside the card at every phone width (measurement pinned
      // by e2e/workout-w9.spec.ts "set row controls fit at 360/375/390").
      return (
        <View className="min-w-0 flex-1 gap-2">
          {rowAllowsExternalLoad ? (
            <View className="min-w-0">
              <Text className="mb-1 text-[11px] font-medium" style={{ color: tokens.textMuted }}>
                {rowIsBodyweight ? 'Added load' : 'Weight'}
              </Text>
              <TextInput
                accessibilityLabel={rowIsBodyweight ? 'Additional load input' : 'Weight'}
                className="rounded-xl border px-3 py-2 text-center text-base"
                style={{
                  height: 48,
                  // Same replaced-element rule as NumberStepperField's input:
                  // a web `<input>` needs `minWidth: 0` before a flex child may
                  // shrink, or the weight field overflows the set row at 360.
                  minWidth: 0,
                  borderColor: tokens.border,
                  backgroundColor: tokens.surfaceElevated,
                  color: tokens.text,
                }}
                value={row.entered.weight}
                onChangeText={(t) =>
                  updateEnteredValues(row.phaseIndex, {
                    weight: sanitizeNumericInput(t, { allowDecimal: true }),
                  })
                }
                placeholder={rowIsBodyweight ? 'optional' : 'e.g. 60'}
                placeholderTextColor={tokens.textMuted}
                keyboardType="decimal-pad"
              />
            </View>
          ) : null}
          <View className="min-w-0 w-full">
            <NumberStepperField
              label={phase.unilateral ? 'Reps / side' : 'Reps'}
              inputAccessibilityLabel={phase.unilateral ? 'Reps / side input' : 'Reps'}
              value={row.entered.reps}
              onChange={(v) => updateEnteredValues(row.phaseIndex, { reps: v })}
              min={1}
              max={200}
              placeholder="—"
            />
          </View>
        </View>
      );
    }
    if (rowIsCardio) {
      return (
        <View className="min-w-0 flex-1 gap-2">
          <NumberStepperField
            label="Duration (seconds)"
            value={row.entered.duration ?? ''}
            onChange={(value) => updateEnteredValues(row.phaseIndex, { duration: value })}
            min={1}
            max={86400}
            placeholder={String(Math.round(phase.durationSeconds))}
          />
          <View className="flex-row gap-2">
            <View className="min-w-0 flex-1">
              <TextInput
                accessibilityLabel="Distance"
                className="rounded-xl border px-3 py-2 text-base"
                style={{
                  height: 48,
                  minWidth: 0,
                  borderColor: tokens.border,
                  backgroundColor: tokens.surfaceElevated,
                  color: tokens.text,
                }}
                value={row.entered.distance ?? ''}
                onChangeText={(value) =>
                  updateEnteredValues(row.phaseIndex, {
                    distance: sanitizeNumericInput(value, { allowDecimal: true }),
                  })
                }
                placeholder="Distance"
                placeholderTextColor={tokens.textMuted}
                keyboardType="decimal-pad"
              />
            </View>
            <View className="min-w-0 flex-1">
              <TextInput
                accessibilityLabel="Pace"
                className="rounded-xl border px-3 py-2 text-base"
                style={{
                  height: 48,
                  minWidth: 0,
                  borderColor: tokens.border,
                  backgroundColor: tokens.surfaceElevated,
                  color: tokens.text,
                }}
                value={row.entered.pace ?? ''}
                onChangeText={(value) =>
                  updateEnteredValues(row.phaseIndex, {
                    pace: sanitizeNumericInput(value, { allowDecimal: true }),
                  })
                }
                placeholder="Pace / speed"
                placeholderTextColor={tokens.textMuted}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
        </View>
      );
    }
    return (
      <View className="min-w-0 flex-1">
        <NumberStepperField
          label="Duration (seconds)"
          value={row.entered.duration ?? ''}
          onChange={(value) => updateEnteredValues(row.phaseIndex, { duration: value })}
          min={1}
          max={86400}
          placeholder={String(Math.round(phase.durationSeconds))}
        />
      </View>
    );
  };

  /** Read-only display of a recorded set row. */
  const renderRecordedSet = (row: SetRow) => {
    const parts: string[] = [];
    if (row.entered.weight) parts.push(`${row.entered.weight} ${weightUnit}`);
    if (row.entered.reps)
      parts.push(`${row.entered.reps}${row.phase.unilateral ? '/side' : ''} reps`);
    if (row.entered.duration) parts.push(`${row.entered.duration}s`);
    if (row.entered.distance) parts.push(`${row.entered.distance} dist`);
    if (row.entered.pace) parts.push(`${row.entered.pace} pace`);
    return (
      <Text className="min-w-0 flex-1 text-sm" style={{ color: tokens.text }} numberOfLines={2}>
        {parts.length > 0 ? parts.join(' · ') : '—'}
      </Text>
    );
  };

  const previousText = (row: SetRow) =>
    row.previous
      ? allowsExternalLoad
        ? `${row.previous.weight}×${row.previous.reps}`
        : `${row.previous.reps} reps`
      : '—';

  const progressLabel = `${sessionProgress.completedSets}/${sessionProgress.totalPrescribedSets} sets`;
  const skippedLabel =
    sessionProgress.skippedSets > 0 ? ` · ${sessionProgress.skippedSets} skipped` : '';
  const remainingSets = Math.max(
    0,
    sessionProgress.totalPrescribedSets -
      sessionProgress.completedSets -
      sessionProgress.skippedSets,
  );
  const completionFraction =
    sessionProgress.totalPrescribedSets > 0
      ? sessionProgress.completedSets / sessionProgress.totalPrescribedSets
      : 0;
  const completionPercent = Math.round(completionFraction * 100);
  const timerLabel = formatWorkoutTime(elapsedSeconds);

  const restBarCard = !isActive ? (
    <View
      className="rounded-2xl border px-4 py-3.5"
      style={{
        borderColor: `${WORKOUT_COLOR}66`,
        backgroundColor: tokens.surfaceElevated,
      }}
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-1.5">
            <MaterialIcons name="timer" size={14} color={sectionAccents.workout.text} />
            <Text
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: sectionAccents.workout.text }}
            >
              Rest
            </Text>
          </View>
          <Text
            className="mt-0.5 text-2xl font-bold"
            style={{ color: tokens.text, fontVariant: ['tabular-nums'] }}
          >
            {formatWorkoutTime(remaining)}
          </Text>
          <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
            {nextActivePhase
              ? `Next: ${nextActivePhase.exerciseName} — Set ${nextActivePhase.setNumber} of ${nextActivePhase.totalSets}`
              : 'Next: finish'}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => handleAdjustRemaining(-REST_SECONDS_STEP)}
            accessibilityRole="button"
            accessibilityLabel={`Reduce rest by ${REST_SECONDS_STEP} seconds`}
            className="items-center justify-center rounded-full"
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: tokens.surface,
              borderWidth: 1,
              borderColor: tokens.border,
            }}
          >
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              −{REST_SECONDS_STEP}s
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleAdjustRemaining(REST_SECONDS_STEP)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${REST_SECONDS_STEP} seconds of rest`}
            className="items-center justify-center rounded-full"
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: tokens.surface,
              borderWidth: 1,
              borderColor: tokens.border,
            }}
          >
            <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
              +{REST_SECONDS_STEP}s
            </Text>
          </Pressable>
          <Button
            label="Skip rest"
            variant="ghost"
            onPress={handleSkip}
            accessibilityLabel="Skip rest"
          />
        </View>
      </View>
    </View>
  ) : null;

  return (
    <WorkspacePage
      title="Workout"
      subtitle="Train with intention."
      moduleTag="Workspace / Workout"
      moduleAccentColor={MODULE_TILES.workout.tile}
      scroll
    >
      {confirmationDialog}
      <TwoColumnGrid
        primary={
          <View className="gap-4">
            {/* Active Momentum Mosaic peach HeroPanel */}
            <HeroPanel
              backgroundColor={MODULE_TILES.workout.tile}
              inkColor={MODULE_TILES.workout.ink}
              eyebrow={`${routine.name} · Active`}
              progress={completionFraction}
              trackColor={MODULE_TILES.workout.onTileTrack}
              fillColor={MODULE_TILES.workout.onTileFill}
            >
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <View className="min-w-0 flex-1 gap-0.5">
                  <View className="flex-row items-baseline gap-3">
                    <Text
                      className="text-2xl font-bold"
                      style={{
                        color: MODULE_TILES.workout.ink,
                        fontFamily: fonts.bold,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {progressLabel}
                    </Text>
                    <Text
                      className="text-base font-semibold"
                      style={{
                        color: MODULE_TILES.workout.ink,
                        opacity: 0.82,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {timerLabel}
                    </Text>
                  </View>
                  <Text
                    className="text-xs"
                    style={{ color: MODULE_TILES.workout.ink, opacity: 0.78 }}
                  >
                    {isActive ? 'Ready for the next set' : 'Resting between sets'}
                    {skippedLabel}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2">
                  <Button
                    label="End workout"
                    accessibilityLabel="End workout"
                    variant="ghost"
                    size="sm"
                    onColor={MODULE_TILES.workout.tile}
                    onPress={handleCancel}
                  />
                  <Button
                    label="Finish"
                    accessibilityLabel="Finish workout"
                    icon="check"
                    size="sm"
                    color={MODULE_TILES.workout.ink}
                    onPress={handleFinishEarly}
                  />
                </View>
              </View>
            </HeroPanel>

            {/* Quick gym controls strip: Weight unit toggle (kg/lb) + rest default */}
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Text className="text-xs font-medium" style={{ color: tokens.textMuted }}>
                  {weightUnitLocked ? 'Weight unit (locked)' : 'Weight unit'}
                </Text>
                <View className="flex-row items-center gap-1.5">
                  {(['kg', 'lb'] as WorkoutWeightUnit[]).map((unitOption) => {
                    const selected = weightUnit === unitOption;
                    return (
                      <Pressable
                        key={unitOption}
                        disabled={weightUnitLocked}
                        onPress={() => {
                          if (!weightUnitLocked) setWeightUnit(unitOption);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Use ${unitOption} weight unit`}
                        accessibilityState={{ selected, disabled: weightUnitLocked }}
                        className="items-center justify-center rounded-xl border px-3 py-1.5"
                        style={{
                          minHeight: 36,
                          opacity: weightUnitLocked && !selected ? 0.45 : 1,
                          backgroundColor: selected
                            ? MODULE_TILES.workout.tile
                            : tokens.surfaceElevated,
                          borderColor: selected ? MODULE_TILES.workout.tile : tokens.border,
                        }}
                      >
                        <Text
                          className="text-xs font-semibold"
                          style={{
                            color: selected ? MODULE_TILES.workout.ink : tokens.text,
                          }}
                        >
                          {unitOption}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View
                className="flex-row items-center gap-2 rounded-xl border px-3 py-1.5"
                style={{
                  minHeight: 36,
                  backgroundColor: tokens.surfaceElevated,
                  borderColor: tokens.border,
                }}
              >
                <MaterialIcons name="timer" size={14} color={tokens.textMuted} />
                <Text
                  className="text-xs font-medium"
                  style={{ color: tokens.text, fontVariant: ['tabular-nums'] }}
                >
                  Rest {restDefault === null ? '…' : `${restDefault}s`}
                </Text>
                <Pressable
                  onPress={() => handleAdjustRestDefault(-REST_SECONDS_STEP)}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease default rest to at least ${REST_SECONDS_MIN} seconds`}
                  hitSlop={8}
                  className="px-1"
                >
                  <Text
                    className="text-sm font-bold"
                    style={{ color: sectionAccents.workout.text }}
                  >
                    −
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleAdjustRestDefault(REST_SECONDS_STEP)}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase default rest up to ${REST_SECONDS_MAX} seconds`}
                  hitSlop={8}
                  className="px-1"
                >
                  <Text
                    className="text-sm font-bold"
                    style={{ color: sectionAccents.workout.text }}
                  >
                    +
                  </Text>
                </Pressable>
              </View>
            </View>

            {restDefault !== null &&
            persistedRestDefault !== null &&
            restDefault !== persistedRestDefault ? (
              <Pressable
                onPress={handlePersistRestDefault}
                accessibilityRole="button"
                accessibilityLabel="Save default rest for future workouts"
                className="self-end"
                hitSlop={8}
              >
                <Text
                  className="text-xs font-semibold"
                  style={{ color: sectionAccents.workout.text }}
                >
                  Save as default for future workouts
                </Text>
              </Pressable>
            ) : null}

            {restPersistError ? (
              <Text
                accessibilityRole="alert"
                className="text-xs"
                style={{ color: tokens.dangerText }}
              >
                Could not save the default rest. Try again.
              </Text>
            ) : null}

            {prNotice ? (
              <Animated.View style={{ opacity: prNoticeOpacity }} accessibilityLiveRegion="polite">
                <View
                  className="flex-row items-center gap-3 rounded-2xl border px-4 py-3"
                  style={{
                    backgroundColor: tokens.successBackground,
                    borderColor: tokens.successBorder,
                  }}
                >
                  <MaterialIcons name="emoji-events" size={20} color={tokens.successText} />
                  <Text
                    className="min-w-0 flex-1 text-sm font-semibold"
                    style={{ color: tokens.successText }}
                    numberOfLines={2}
                  >
                    {`PR! ${prNotice.exerciseName} · est. ${formatMetricNumber(prNotice.estimated1RM)} ${weightUnit}`}
                  </Text>
                  <Pressable
                    onPress={dismissPrNotice}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss personal record notice"
                    hitSlop={8}
                  >
                    <MaterialIcons name="close" size={18} color={tokens.successText} />
                  </Pressable>
                </View>
              </Animated.View>
            ) : null}

            {/* Active exercise performance card */}
            <Card accentColor={WORKOUT_COLOR} className="mb-0">
              <View className="flex-row items-center gap-3">
                <View
                  className="h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: MODULE_TILES.workout.tile }}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  <MaterialIcons name="fitness-center" size={20} color={MODULE_TILES.workout.ink} />
                </View>
                <View className="min-w-0 flex-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text
                      className="min-w-0 flex-1 text-lg font-semibold"
                      style={{ color: tokens.text }}
                      numberOfLines={2}
                    >
                      {descriptorPhase.exerciseName}
                    </Text>
                    {descriptorPhase.totalSets > 0 ? (
                      <Text
                        className="text-xs font-medium"
                        style={{ color: tokens.textMuted, fontVariant: ['tabular-nums'] }}
                      >
                        {`Set ${descriptorPhase.setNumber} of ${descriptorPhase.totalSets}`}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    className="mt-0.5 text-xs font-medium"
                    style={{ color: sectionAccents.workout.text }}
                  >
                    {isLegacyFreeText
                      ? 'Legacy strength entry'
                      : descriptorPhase.modality?.replace('_', ' ')}{' '}
                    · {targetText}
                  </Text>
                </View>
              </View>

              <View className="mt-2.5 flex-row items-center justify-between gap-2">
                <Text className="min-w-0 flex-1 text-xs" style={{ color: tokens.textMuted }}>
                  {descriptorPhase.unilateral
                    ? 'Reps are recorded per side'
                    : 'Previous set shown per row'}
                </Text>
                <Pressable
                  onPress={() => setShowFormGuide((prev) => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel={showFormGuide ? 'Hide form guide' : 'Show form guide'}
                  className="rounded-full border px-3 py-1"
                  style={{
                    borderColor: showFormGuide ? WORKOUT_COLOR : tokens.border,
                    backgroundColor: tokens.surfaceElevated,
                  }}
                >
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: sectionAccents.workout.text }}
                  >
                    {showFormGuide ? 'Hide form' : 'Form guide'}
                  </Text>
                </Pressable>
              </View>

              {showFormGuide ? (
                <View className="mt-3">
                  <ExerciseDiagramCard
                    catalogExerciseId={descriptorPhase.catalogExerciseId}
                    exerciseName={descriptorPhase.exerciseName}
                    accentColor={WORKOUT_COLOR}
                    compact
                  />
                </View>
              ) : null}

              <View className="mt-3">
                <View className="flex-row items-center gap-2 pb-1.5">
                  <Text
                    className="text-[11px] font-semibold uppercase"
                    style={{ color: tokens.textMuted, width: 32 }}
                  >
                    Set
                  </Text>
                  <Text
                    className="min-w-0 flex-1 text-[11px] font-semibold uppercase"
                    style={{ color: tokens.textMuted }}
                  >
                    {isLoadBased
                      ? `Previous · Log (${weightUnit})`
                      : isCardio
                        ? 'Previous · Duration · Distance'
                        : 'Previous · Duration'}
                  </Text>
                  <Text
                    className="text-center text-[11px] font-semibold uppercase"
                    style={{ color: tokens.textMuted, width: SET_NODE_TARGET }}
                  >
                    Done
                  </Text>
                </View>
                {setRows.map((row) => {
                  const isCurrent = row.state === 'current';
                  return (
                    <View
                      key={row.phaseIndex}
                      className="flex-row items-center gap-2 border-t py-2.5"
                      style={{
                        minHeight: 48,
                        borderTopColor: tokens.border,
                        backgroundColor: isCurrent ? `${WORKOUT_COLOR}12` : 'transparent',
                        borderRadius: isCurrent ? 12 : 0,
                        paddingHorizontal: isCurrent ? 6 : 0,
                      }}
                    >
                      <Text
                        className="text-sm font-semibold"
                        style={{
                          width: 32,
                          fontVariant: ['tabular-nums'],
                          color:
                            row.state === 'skipped' || row.state === 'upcoming'
                              ? tokens.textMuted
                              : tokens.text,
                        }}
                      >
                        {row.setNumber}
                      </Text>
                      <View className="min-w-0 flex-1">
                        <Text
                          className="text-[11px]"
                          style={{ color: tokens.textMuted, fontVariant: ['tabular-nums'] }}
                        >
                          {previousText(row)}
                        </Text>
                        {row.state === 'upcoming' ? (
                          <Text className="text-sm" style={{ color: tokens.textMuted }}>
                            —
                          </Text>
                        ) : row.state === 'current' ? (
                          renderSetInputs(row)
                        ) : (
                          renderRecordedSet(row)
                        )}
                        {row.state === 'completed' ? (
                          <Text className="text-[11px]" style={{ color: tokens.textMuted }}>
                            {`Set ${row.setNumber} completed`}
                          </Text>
                        ) : null}
                      </View>
                      {row.state === 'completed' ? (
                        <SetCheckNode checked />
                      ) : row.state === 'skipped' ? (
                        <View className="items-center" style={{ width: SET_NODE_TARGET }}>
                          <MaterialIcons
                            name="remove-circle-outline"
                            size={22}
                            color={tokens.textMuted}
                          />
                          <Text
                            className="text-[9px] font-semibold uppercase"
                            style={{ color: tokens.textMuted }}
                          >
                            Skip
                          </Text>
                        </View>
                      ) : row.state === 'current' ? (
                        <SetCheckNode
                          checked={false}
                          label={`Complete set ${row.setNumber}`}
                          onPress={handleCompleteSet}
                        />
                      ) : (
                        <View className="items-center" style={{ width: SET_NODE_TARGET }}>
                          <View
                            className="rounded-full border"
                            style={{
                              width: 22,
                              height: 22,
                              borderColor: setCheckNodeVisual({
                                checked: false,
                                surface: tokens.surface,
                                text: tokens.text,
                                textMuted: tokens.textMuted,
                                onSolid: tokens.onSolid,
                              }).outline,
                            }}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {effortScale !== 'off' && actionableRow ? (
                <View className="mt-3">
                  <NumberStepperField
                    label={effortScale === 'rir' ? 'RIR (reps in reserve)' : 'RPE (1–10)'}
                    value={actionableRow.entered.effort ?? ''}
                    onChange={(value) =>
                      updateEnteredValues(actionableRow.phaseIndex, { effort: value })
                    }
                    min={effortScale === 'rir' ? 0 : 1}
                    max={10}
                    placeholder="—"
                  />
                </View>
              ) : null}

              {progressionGuidance}

              <View className="mt-4 flex-row flex-wrap items-center gap-2">
                {!isRunning ? (
                  <Button label="Start" onPress={handleStart} color={WORKOUT_COLOR} />
                ) : null}
                {isActive ? (
                  <Button
                    label="Skip set"
                    variant="ghost"
                    onPress={handleSkip}
                    accessibilityLabel="Skip set"
                  />
                ) : null}
                {canAddSet ? (
                  <Button
                    label="Add set"
                    variant="ghost"
                    onPress={handleAddSet}
                    accessibilityLabel="Add set"
                  />
                ) : null}
              </View>

              {isRunning && isActive && actionableRow ? (
                <Text
                  className="mt-3 text-center text-xs"
                  style={{ color: tokens.textMuted, fontVariant: ['tabular-nums'] }}
                >
                  {phaseRunsOnTimer(actionableRow.phase)
                    ? `Work timer ${formatWorkoutTime(remaining)}`
                    : `Work timer ${formatWorkoutTime(remaining)} · pacing aid — complete the set when done`}
                </Text>
              ) : null}
            </Card>

            {/* Docked/prominent rest timer bar below the active set table */}
            {restBarCard}
          </View>
        }
        secondary={
          <View className="gap-4">
            <Card accentColor={WORKOUT_COLOR} className="mb-0">
              <Text variant="titleMd" style={{ color: tokens.text }} className="mb-2.5">
                Session overview
              </Text>
              <MetricTrio
                items={[
                  { id: 'sets-done', value: sessionProgress.completedSets, label: 'Sets' },
                  { id: 'remaining', value: remainingSets, label: 'Remaining' },
                  { id: 'complete-pct', value: `${completionPercent}%`, label: 'Complete' },
                ]}
              />
              <View className="mt-3">
                <ProgressBar progress={completionFraction} accentColor={WORKOUT_COLOR} height={6} />
              </View>
            </Card>

            <Card accentColor={WORKOUT_COLOR} className="mb-0">
              <Text variant="titleMd" style={{ color: tokens.text }}>
                Up next
              </Text>
              <Text className="mt-1.5 text-sm" style={{ color: tokens.textMuted }}>
                {nextActivePhase
                  ? `${nextActivePhase.exerciseName} · Set ${nextActivePhase.setNumber} of ${nextActivePhase.totalSets}`
                  : 'Final set — finish to save your workout.'}
              </Text>
              <Text className="mt-2 text-xs" style={{ color: tokens.textMuted }}>
                Default for new sets: {restDefault === null ? '…' : `${restDefault}s`}. Sets at 0s
                skip rest and run back-to-back.
              </Text>
            </Card>
          </View>
        }
      />
    </WorkspacePage>
  );
}
