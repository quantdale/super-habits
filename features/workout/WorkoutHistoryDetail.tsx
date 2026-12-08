import { Text } from '@/core/ui/Text';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '@/core/providers/themeContext';
import { Modal } from '@/core/ui/Modal';
import { Card } from '@/core/ui/Card';
import { Button } from '@/core/ui/Button';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { ValidationError } from '@/core/ui/ValidationError';
import {
  computePersonalRecords,
  computeSessionTotalSets,
  computeSessionTotalVolume,
  formatWorkoutTime,
  isQuickLoggedSession,
  parseHistoricalSetEditInputs,
  type LoggedSet,
} from './workout.domain';
import { QuickLogBadge } from './QuickLogBadge';
import {
  deleteWorkoutLog,
  getExerciseAllTimePersonalRecords,
  getWorkoutLogDetail,
  updateWorkoutSessionSet,
  type ExerciseAllTimePersonalRecords,
  type WorkoutLogDetail,
} from './workout.data';
import { workoutWriteFailureCopy } from './workoutWriteFailure';
import { SECTION_COLORS } from '@/constants/sectionColors';
import type { WorkoutModality, WorkoutSessionSet, WorkoutWeightUnit } from '@/core/db/types';

const COLOR = SECTION_COLORS.workout;

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatSetLine(
  weight: number | null,
  reps: number | null,
  unit: WorkoutWeightUnit = 'kg',
): string {
  if (weight === null && reps === null) return 'not recorded';
  const weightText = weight === null ? '?' : `${weight} ${unit}`;
  const repsText = reps === null ? '?' : String(reps);
  return `${weightText} × ${repsText}`;
}

function formatHistoricalSetLine(
  set: WorkoutSessionSet,
  modality: WorkoutModality | null | undefined,
  defaultUnit: WorkoutWeightUnit = 'kg',
): string {
  if (set.completed !== 1) return 'skipped';

  const effort =
    set.effort_value != null && set.effort_scale
      ? ` · ${set.effort_scale.toUpperCase()} ${set.effort_value}`
      : '';

  if (modality === 'timed') {
    return `${set.duration_seconds == null ? 'duration not recorded' : `${set.duration_seconds}s`}${effort}`;
  }

  if (modality === 'cardio') {
    const details = [
      set.duration_seconds == null ? null : `${set.duration_seconds}s`,
      set.distance == null ? null : `${set.distance} distance`,
      set.pace == null ? null : `pace ${set.pace}`,
    ].filter((value): value is string => value !== null);
    return `${details.length > 0 ? details.join(' · ') : 'not recorded'}${effort}`;
  }

  if (modality === 'bodyweight') {
    const reps = set.reps == null ? 'reps not recorded' : `${set.reps} reps`;
    const load =
      set.weight == null ? '' : ` · +${set.weight} ${set.weight_unit ?? defaultUnit}`.trimEnd();
    return `${reps}${load}${effort}`;
  }

  return `${formatSetLine(set.weight, set.reps, set.weight_unit ?? defaultUnit)}${effort}`;
}

/** Whole numbers stay bare; fractional totals keep one decimal. */
function formatMetricNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

type Props = {
  visible: boolean;
  logId: string | null;
  /** Display unit for record/volume math (the user's weight unit). */
  weightUnit?: WorkoutWeightUnit;
  onClose: () => void;
  onDeleted: () => void;
  onUpdated?: () => void;
};

/**
 * Per-session history detail: every logged exercise with its recorded sets,
 * session totals, and any personal records recorded in the session.
 */
export function WorkoutHistoryDetailModal({
  visible,
  logId,
  weightUnit = 'kg',
  onClose,
  onDeleted,
  onUpdated,
}: Props) {
  const { tokens } = useAppTheme();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const { begin } = useGuardedAsyncRefresh();
  const [detail, setDetail] = useState<WorkoutLogDetail | null>(null);
  const [allTimePrs, setAllTimePrs] = useState<Record<string, ExerciseAllTimePersonalRecords>>({});
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  const [savingSet, setSavingSet] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // A rejected delete must be reported inside this dialog: the log stays in
  // history, so closing as if it were removed would be a silent divergence.
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // This dialog stays MOUNTED while `visible`/`logId` change (WorkoutScreen
  // renders it with `visible={detailLogId !== null}` and passes the id), so a
  // failure raised for one session would otherwise be shown over the next one.
  // Retire it whenever the TARGET changes or the dialog closes; keep it across
  // an in-place retry of the same log, which is exactly when the user needs it.
  // Render-time adjustment, not an effect (the documented pattern — remounting
  // is not an option because the close animation, the refresh unit and
  // `useGuardedAsyncRefresh` all rely on a stable instance):
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [lastTarget, setLastTarget] = useState<{ visible: boolean; logId: string | null }>({
    visible,
    logId,
  });
  if (lastTarget.visible !== visible || lastTarget.logId !== logId) {
    setLastTarget({ visible, logId });
    setDeleteError(null);
  }

  const refresh = useCallback(async () => {
    if (!logId) return;
    // Refresh unit (audit C §12): reopening on another log, or closing the
    // modal, must not let this run's `finally` clear the newer run's spinner.
    const isCurrent = begin();
    setLoading(true);
    try {
      const nextDetail = await getWorkoutLogDetail(logId);
      if (!isCurrent()) return;
      setDetail(nextDetail);
      if (nextDetail) {
        const entries = await Promise.all(
          nextDetail.exercises.map(
            async (ex) =>
              [
                ex.id,
                await getExerciseAllTimePersonalRecords({
                  catalogExerciseId: ex.catalog_exercise_id ?? null,
                  exerciseName: ex.exercise_name,
                  weightUnit,
                }),
              ] as const,
          ),
        );
        if (isCurrent()) {
          setAllTimePrs(Object.fromEntries(entries));
        }
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [begin, logId, weightUnit]);

  useEffect(() => {
    if (!visible || !logId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [visible, logId, refresh]);

  const totalSets = detail
    ? computeSessionTotalSets(detail.exercises.map((e) => ({ setsCompleted: e.sets_completed })))
    : 0;
  // Real per-set provenance: skipped sets are excluded from PR math; sets
  // without recorded weight/reps stay unknown (null), never zero.
  const exerciseNameById = new Map(
    (detail?.exercises ?? []).map((ex) => [ex.id, ex.exercise_name]),
  );
  const modalityByExerciseId = new Map(
    (detail?.exercises ?? []).map((ex) => [ex.id, ex.modality ?? null]),
  );
  const catalogExerciseIdByExerciseId = new Map(
    (detail?.exercises ?? []).map((ex) => [ex.id, ex.catalog_exercise_id ?? null]),
  );
  const loggedSets: LoggedSet[] = (detail?.sets ?? [])
    .filter((set) => set.completed === 1)
    .flatMap((set) => {
      const exerciseName = exerciseNameById.get(set.session_exercise_id);
      if (!exerciseName) return [];
      return [
        {
          exerciseName,
          catalogExerciseId: catalogExerciseIdByExerciseId.get(set.session_exercise_id) ?? null,
          modality: modalityByExerciseId.get(set.session_exercise_id) ?? undefined,
          weight: set.weight,
          weightUnit: set.weight_unit,
          reps: set.reps,
          durationSeconds: set.duration_seconds,
          distance: set.distance,
        },
      ];
    });
  const prs = computePersonalRecords(loggedSets, weightUnit);
  const isQuickLog = detail ? isQuickLoggedSession(detail.exercises.length) : false;
  const totalVolume = computeSessionTotalVolume(
    (detail?.sets ?? []).map((set) => ({
      weight: set.weight,
      weightUnit: set.weight_unit,
      reps: set.reps,
      completed: set.completed === 1,
      modality: modalityByExerciseId.get(set.session_exercise_id) ?? undefined,
    })),
    weightUnit,
  );

  const handleDeleteSession = useCallback(async () => {
    if (!logId || !detail) return;
    const confirmed = await confirm({
      title: 'Delete logged session',
      message: `Delete “${detail.routineName ?? 'this workout'}” permanently? Every set recorded in this session is removed from history, volume, and personal records. Your routine template stays intact. This cannot be undone.`,
      confirmLabel: 'Delete session',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    setDeleting(true);
    try {
      await deleteWorkoutLog(logId);
      setDeleteError(null);
      onDeleted();
    } catch (error) {
      // The session is still stored (and still in the history list behind this
      // dialog), so the dialog stays open and offers the retry. The message
      // outlives an in-place retry of THIS log and is retired by the target
      // reset above once the dialog closes or another session is opened.
      setDeleteError(workoutWriteFailureCopy(error, 'Could not delete that session. Try again.'));
    } finally {
      setDeleting(false);
    }
  }, [confirm, detail, logId, onDeleted]);

  return (
    <Modal visible={visible} onClose={onClose} title="Session detail" scroll>
      {loading && !detail ? (
        <Text className="text-sm" style={{ color: tokens.textMuted }}>
          Loading session…
        </Text>
      ) : !detail ? (
        <EmptyStateCard
          accentColor={COLOR}
          title="Session not found"
          description="This workout log is no longer available."
          icon={<MaterialIcons name="history" size={24} color={COLOR} />}
        />
      ) : (
        <>
          <ValidationError message={deleteError} />
          <View className="mb-4">
            <Text className="text-base font-semibold" style={{ color: tokens.text }}>
              {detail.routineName ?? 'Workout'}
            </Text>
            <Text className="mt-0.5 text-sm" style={{ color: tokens.textMuted }}>
              {formatSessionDate(detail.log.completed_at)}
            </Text>
            {isQuickLog ? (
              <View className="mt-2">
                <QuickLogBadge />
              </View>
            ) : null}
            {detail.log.notes ? (
              <Text className="mt-2 text-sm italic" style={{ color: tokens.textMuted }}>
                “{detail.log.notes}”
              </Text>
            ) : null}
            {isQuickLog ? (
              <Text className="mt-2 text-sm italic" style={{ color: tokens.textMuted }}>
                Quick log — no exercises recorded.
              </Text>
            ) : null}
          </View>

          <View className="mb-4 flex-row gap-3">
            <View
              className="flex-1 rounded-2xl border px-4 py-3"
              style={{ borderColor: `${COLOR}33`, backgroundColor: `${COLOR}14` }}
            >
              <Text className="text-xl font-semibold" style={{ color: tokens.text }}>
                {detail.exercises.length}
              </Text>
              <Text className="text-xs" style={{ color: tokens.textMuted }}>
                Exercises
              </Text>
            </View>
            <View
              className="flex-1 rounded-2xl border px-4 py-3"
              style={{ borderColor: `${COLOR}33`, backgroundColor: `${COLOR}14` }}
            >
              <Text className="text-xl font-semibold" style={{ color: tokens.text }}>
                {totalSets}
              </Text>
              <Text className="text-xs" style={{ color: tokens.textMuted }}>
                Total sets
              </Text>
            </View>
            <View
              className="flex-1 rounded-2xl border px-4 py-3"
              style={{ borderColor: `${COLOR}33`, backgroundColor: `${COLOR}14` }}
            >
              <Text className="text-xl font-semibold" style={{ color: tokens.text }}>
                {formatMetricNumber(totalVolume)}
              </Text>
              <Text className="text-xs" style={{ color: tokens.textMuted }}>
                Volume ({weightUnit})
              </Text>
            </View>
            {detail.log.duration_seconds != null ? (
              <View
                className="flex-1 rounded-2xl border px-4 py-3"
                style={{ borderColor: `${COLOR}33`, backgroundColor: `${COLOR}14` }}
              >
                <Text className="text-xl font-semibold" style={{ color: tokens.text }}>
                  {formatWorkoutTime(detail.log.duration_seconds)}
                </Text>
                <Text className="text-xs" style={{ color: tokens.textMuted }}>
                  Duration
                </Text>
              </View>
            ) : null}
          </View>

          <View className="gap-3">
            {detail.exercises.map((ex) => {
              const exerciseSets = detail.sets.filter((s) => s.session_exercise_id === ex.id);
              return (
                <Card key={ex.id} accentColor={COLOR}>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-base font-medium" style={{ color: tokens.text }}>
                      {ex.exercise_name}
                      {ex.unilateral === 1 ? ' · per side' : ''}
                    </Text>
                    <Text className="text-sm" style={{ color: tokens.textMuted }}>
                      {ex.sets_completed} set{ex.sets_completed === 1 ? '' : 's'}
                    </Text>
                  </View>
                  {exerciseSets.length > 0 ? (
                    <View className="mt-2 gap-1.5">
                      {exerciseSets.map((set) => {
                        const isEditing = editingSetId === set.id;
                        const setUnit = set.weight_unit ?? weightUnit;
                        if (isEditing) {
                          return (
                            <View
                              key={set.id}
                              className="gap-2 rounded-xl border p-2"
                              style={{ borderColor: tokens.border }}
                            >
                              <Text
                                className="text-xs font-semibold"
                                style={{ color: tokens.text }}
                              >
                                Edit Set {set.set_number}
                              </Text>
                              <View className="flex-row gap-2">
                                <TextInput
                                  accessibilityLabel={`Edit set ${set.set_number} weight (${setUnit})`}
                                  value={editWeight}
                                  onChangeText={setEditWeight}
                                  placeholder={`Weight (${setUnit})`}
                                  keyboardType="decimal-pad"
                                  className="flex-1 rounded-lg border px-2 py-1 text-xs"
                                  style={{ borderColor: tokens.border, color: tokens.text }}
                                />
                                <TextInput
                                  accessibilityLabel={`Edit set ${set.set_number} reps`}
                                  value={editReps}
                                  onChangeText={setEditReps}
                                  placeholder="Reps"
                                  keyboardType="numeric"
                                  className="flex-1 rounded-lg border px-2 py-1 text-xs"
                                  style={{ borderColor: tokens.border, color: tokens.text }}
                                />
                              </View>
                              {editError ? (
                                <Text className="text-xs" style={{ color: tokens.dangerText }}>
                                  {editError}
                                </Text>
                              ) : null}
                              <View className="flex-row justify-end gap-2">
                                <Button
                                  label="Cancel"
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => {
                                    setEditingSetId(null);
                                    setEditError(null);
                                  }}
                                />
                                <Button
                                  label="Save"
                                  size="sm"
                                  color={COLOR}
                                  loading={savingSet}
                                  onPress={() => {
                                    const parsed = parseHistoricalSetEditInputs(
                                      editWeight,
                                      editReps,
                                    );
                                    if (!parsed.ok) {
                                      setEditError(parsed.error);
                                      return;
                                    }
                                    setSavingSet(true);
                                    setEditError(null);
                                    void updateWorkoutSessionSet({
                                      setId: set.id,
                                      exerciseName: ex.exercise_name,
                                      weight: parsed.weight,
                                      reps: parsed.reps,
                                      durationSeconds: set.duration_seconds,
                                      distance: set.distance,
                                      pace: set.pace,
                                      completed: set.completed === 1,
                                    })
                                      .then(() => {
                                        setEditingSetId(null);
                                        onUpdated?.();
                                        return refresh();
                                      })
                                      .catch((err) => {
                                        setEditError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Could not update set.',
                                        );
                                      })
                                      .finally(() => setSavingSet(false));
                                  }}
                                />
                              </View>
                            </View>
                          );
                        }
                        return (
                          <View
                            key={set.id}
                            className="flex-row items-center justify-between gap-2"
                          >
                            <Text className="text-xs" style={{ color: tokens.textMuted }}>
                              Set {set.set_number}:{' '}
                              {formatHistoricalSetLine(set, ex.modality, weightUnit)}
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Edit ${ex.exercise_name} set ${set.set_number}`}
                              hitSlop={8}
                              onPress={() => {
                                setEditingSetId(set.id);
                                setEditWeight(set.weight == null ? '' : String(set.weight));
                                setEditReps(set.reps == null ? '' : String(set.reps));
                                setEditError(null);
                              }}
                            >
                              <Text className="text-xs font-semibold" style={{ color: COLOR }}>
                                Edit
                              </Text>
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                  {allTimePrs[ex.id]?.bestWeight != null ||
                  allTimePrs[ex.id]?.bestDurationSeconds != null ? (
                    <Text className="mt-2 text-xs" style={{ color: tokens.textMuted }}>
                      All-time best:{' '}
                      {[
                        allTimePrs[ex.id]?.bestWeight != null
                          ? `${allTimePrs[ex.id].bestWeight} ${weightUnit}`
                          : null,
                        allTimePrs[ex.id]?.bestE1rm != null
                          ? `est. 1RM ${allTimePrs[ex.id].bestE1rm} ${weightUnit}`
                          : null,
                        allTimePrs[ex.id]?.bestDurationSeconds != null
                          ? formatWorkoutTime(allTimePrs[ex.id].bestDurationSeconds!)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : null}
                  {prs.some((pr) => pr.exerciseName === ex.exercise_name) ? (
                    <View className="mt-2 flex-row items-center gap-1">
                      <MaterialIcons name="emoji-events" size={16} color={COLOR} />
                      <Text className="text-xs font-semibold" style={{ color: tokens.text }}>
                        Personal record
                      </Text>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>

          <View className="mt-5">
            <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
              Session personal records
            </Text>
            {prs.length === 0 ? (
              <Text className="text-sm" style={{ color: tokens.textMuted }}>
                No measurable performance recorded yet. Strength, timed, and cardio records appear
                when the corresponding set data is present.
              </Text>
            ) : (
              prs.map((pr) => (
                <View key={pr.exerciseName} className="flex-row items-center justify-between py-1">
                  <Text className="text-sm" style={{ color: tokens.text }}>
                    {pr.exerciseName}
                  </Text>
                  <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
                    {[
                      pr.bestTimedDurationSeconds > 0
                        ? `best ${formatWorkoutTime(pr.bestTimedDurationSeconds)}`
                        : null,
                      pr.bestEstimated1RM > 0
                        ? `est. 1RM ${Math.round(pr.bestEstimated1RM)} ${weightUnit}`
                        : null,
                      pr.bestTopSetWeight > 0 ? `top ${pr.bestTopSetWeight} ${weightUnit}` : null,
                      pr.bestRepSet
                        ? `reps ${pr.bestRepSet.reps} @ ${pr.bestRepSet.weight} ${weightUnit}`
                        : null,
                      pr.bestCardioDistance > 0 ? `distance ${pr.bestCardioDistance}` : null,
                    ]
                      .filter((value): value is string => value !== null)
                      .join(' · ')}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View className="mt-6 border-t pt-4" style={{ borderColor: tokens.border }}>
            <Text className="mb-2 text-xs" style={{ color: tokens.textMuted }}>
              Logged this by mistake? Deleting removes this session from history, volume, and
              personal records — your routine template and past sessions stay untouched.
            </Text>
            <Button
              label="Delete session"
              accessibilityLabel="Delete logged session"
              variant="danger"
              loading={deleting}
              onPress={() => {
                void handleDeleteSession();
              }}
            />
          </View>
          {confirmationDialog}
        </>
      )}
    </Modal>
  );
}
