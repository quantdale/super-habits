import { Text } from '@/core/ui/Text';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '@/core/providers/themeContext';
import { Modal } from '@/core/ui/Modal';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import {
  listExercises,
  addExercise,
  deleteExercise,
  listSets,
  addDefaultSet,
  updateSet,
  deleteSet,
  updateExercise,
  updateExerciseOrder,
  updateSetPrescription,
  listCustomExercises,
  createCustomExercise,
  updateRoutine,
} from './workout.data';
import type { RoutineExercise, RoutineExerciseSet } from './types';
import type { CustomExercise, WorkoutModality, WorkoutProgressionMode } from '@/core/db/types';
import {
  BUILT_IN_EXERCISES,
  buildExerciseSearchText,
  exerciseSupportsExternalLoad,
  getExerciseAliases,
  type ExerciseCatalogItem,
} from './exerciseCatalog';
import { SECTION_COLORS } from '@/constants/sectionColors';
import { workoutHeroVisual } from './workoutLanding.visual';
import { ValidationError } from '@/core/ui/ValidationError';
import { validateExerciseName, validateRoutineName, validateSetTiming } from '@/lib/validation';
import { parseNumericInput } from '@/lib/numericInput';
import { createSnapshotSequencer } from '@/lib/snapshotSequencer';
import { DraftNumberField } from './DraftNumberField';
import { DraftTextField } from './DraftTextField';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { PillChip } from '@/core/ui/PillChip';
import { TextField } from '@/core/ui/TextField';
import { RoutineExerciseCard } from './RoutineExerciseCard';
import { CustomExerciseManagerModal } from './CustomExerciseManager';
import { workoutWriteFailureCopy } from './workoutWriteFailure';

const COLOR = SECTION_COLORS.workout;

type ExerciseWithSets = RoutineExercise & { sets: RoutineExerciseSet[] };

function summarizeExerciseSets(sets: RoutineExerciseSet[]): string {
  if (sets.length === 0) return 'No sets';
  const first = sets[0];
  const allSameActive = sets.every((s) => s.active_seconds === first.active_seconds);
  const allSameRest = sets.every((s) => s.rest_seconds === first.rest_seconds);
  const head = `${sets.length} set${sets.length === 1 ? '' : 's'}`;
  if (allSameActive && allSameRest) {
    const restLabel = first.rest_seconds === 0 ? 'no rest' : `${first.rest_seconds}s`;
    return `${head} · ${first.active_seconds}s / ${restLabel}`;
  }
  return `${head} · mixed`;
}

function displayModality(exercise: RoutineExercise): WorkoutModality | null {
  if (!exercise.catalog_exercise_id) return null;
  return exercise.modality ?? 'timed';
}

const MODALITY_LABELS: Record<WorkoutModality, string> = {
  weighted_strength: 'Strength',
  bodyweight: 'Bodyweight',
  timed: 'Timed',
  cardio: 'Cardio',
};

function parseCustomAreas(raw: string): string[] {
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

type Props = {
  visible: boolean;
  routineId: string;
  routineName: string;
  onClose: () => void;
  onDelete: () => void | Promise<void>;
  deleteError: string | null;
  onStartWorkout: () => void | Promise<void>;
  onUseAsTemplate?: () => void | Promise<void>;
  onRenamed?: (name: string) => void | Promise<void>;
};

export function RoutineDetailModal({
  visible,
  routineId,
  routineName,
  onClose,
  onDelete,
  deleteError,
  onStartWorkout,
  onUseAsTemplate,
  onRenamed,
}: Props) {
  const { tokens, resolvedTheme } = useAppTheme();
  const heroVisual = workoutHeroVisual({
    text: tokens.text,
    textMuted: tokens.textMuted,
    button: tokens.button,
    appearance: resolvedTheme,
  });
  const heroInk = heroVisual.ink;
  const heroMutedInk = heroVisual.muttedInk;
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const [exercises, setExercises] = useState<ExerciseWithSets[]>([]);
  const [newExerciseName, setNewExerciseName] = useState('');
  const [workoutError, setWorkoutError] = useState<string | null>(null);
  // Same failure, mirrored for the surfaces that sit ON TOP of this sheet: the
  // library picker and the custom-exercise manager are their own dialogs, so an
  // alert rendered here would be behind them and read as silence.
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerPending, setPickerPending] = useState(false);
  const [pickerClosing, setPickerClosing] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerArea, setPickerArea] = useState<string | null>(null);
  const [pickerEquipment, setPickerEquipment] = useState<string | null>(null);
  const [pickerModality, setPickerModality] = useState<WorkoutModality | null>(null);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [customName, setCustomName] = useState('');
  const [customArea, setCustomArea] = useState('full-body');
  const [customEquipment, setCustomEquipment] = useState('');
  const [customModality, setCustomModality] = useState<WorkoutModality>('weighted_strength');
  const [customAliases, setCustomAliases] = useState('');
  const [customInstructions, setCustomInstructions] = useState('');
  const [customUnilateral, setCustomUnilateral] = useState(false);
  const [customSupportsExternalLoad, setCustomSupportsExternalLoad] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  const [managerVisible, setManagerVisible] = useState(false);
  const [managerPending, setManagerPending] = useState(false);
  const [managerClosing, setManagerClosing] = useState(false);
  const pendingBuilderMutationsRef = useRef<Promise<void>>(Promise.resolve());
  const snapshotSequencerRef = useRef(createSnapshotSequencer());

  const refresh = useCallback(async () => {
    const seq = snapshotSequencerRef.current.begin();
    const exList = await listExercises(routineId);
    const withSets = await Promise.all(
      exList.map(async (ex) => ({
        ...ex,
        sets: await listSets(ex.id),
      })),
    );
    // Two overlapping refreshes can resolve out of order; a slower older read
    // must never overwrite the state a newer read already applied.
    if (!snapshotSequencerRef.current.claim(seq)) return;
    setExercises(withSets);
  }, [routineId]);

  // Text inputs and prescription chips can emit several writes before React
  // has rendered the next snapshot. Serialize those writes and make the
  // primary action wait for them, so a session never starts while edits are
  // still in flight. A REJECTED edit is surfaced in the editor and the
  // session then starts from SQLite's committed configuration (the queue
  // resolves on failure by design — see surfaceBuilderFailure).
  const queueBuilderMutation = useCallback((mutation: () => Promise<void>): Promise<void> => {
    const next = pendingBuilderMutationsRef.current.then(mutation, mutation);
    pendingBuilderMutationsRef.current = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }, []);

  const handleStartWorkout = useCallback(async () => {
    if (isStarting) return;
    setIsStarting(true);
    try {
      await pendingBuilderMutationsRef.current;
      await onStartWorkout();
    } finally {
      setIsStarting(false);
    }
  }, [isStarting, onStartWorkout]);

  // A rejected builder write must never be silent: surface it in the editor
  // and swallow the rejection so the caller's follow-up refresh still re-syncs
  // the UI to SQLite and no unhandled rejection escapes the queue.
  const surfaceBuilderFailure = useCallback(
    async (mutation: () => Promise<void>): Promise<void> => {
      try {
        await mutation();
        setWorkoutError(null);
        setSheetError(null);
      } catch (error) {
        setWorkoutError(workoutWriteFailureCopy(error, 'Could not save the change. Try again.'));
      }
    },
    [],
  );

  const queuedUpdateExercise = useCallback(
    (id: string, updates: Parameters<typeof updateExercise>[1]) =>
      queueBuilderMutation(() => surfaceBuilderFailure(() => updateExercise(id, updates))),
    [queueBuilderMutation, surfaceBuilderFailure],
  );

  const queuedUpdateSet = useCallback(
    (id: string, updates: Parameters<typeof updateSet>[1]) =>
      queueBuilderMutation(() => surfaceBuilderFailure(() => updateSet(id, updates))),
    [queueBuilderMutation, surfaceBuilderFailure],
  );

  const queuedUpdateSetPrescription = useCallback(
    (id: string, updates: Parameters<typeof updateSetPrescription>[1]) =>
      queueBuilderMutation(() => surfaceBuilderFailure(() => updateSetPrescription(id, updates))),
    [queueBuilderMutation, surfaceBuilderFailure],
  );

  const queuedDeleteSet = useCallback(
    (id: string) => queueBuilderMutation(() => surfaceBuilderFailure(() => deleteSet(id))),
    [queueBuilderMutation, surfaceBuilderFailure],
  );

  const queuedAddDefaultSet = useCallback(
    (exerciseId: string) =>
      queueBuilderMutation(() => surfaceBuilderFailure(() => addDefaultSet(exerciseId))),
    [queueBuilderMutation, surfaceBuilderFailure],
  );

  useEffect(() => {
    if (!visible || !routineId) return;
    // Data fetch on open: setExercises fires after the awaits inside
    // refresh(), not synchronously in this effect body. The read waits for
    // builder writes still queued from the previous open: the editor's draft
    // fields seed ONCE from the snapshot they mount with, so a snapshot read
    // ahead of a just-typed value would show it blank for the whole session.
    const sequencer = snapshotSequencerRef.current;
    void pendingBuilderMutationsRef.current.then(refresh);
    return () => {
      // Closing drops this open's rows and invalidates every refresh still in
      // flight, so a reopen can only render rows read after the queue drained.
      sequencer.claim(sequencer.begin());
      setExercises([]);
    };
  }, [visible, routineId, refresh]);

  useEffect(() => {
    if (!pickerVisible) return;
    void listCustomExercises()
      .then(setCustomExercises)
      .catch(() => setCustomExercises([]));
  }, [pickerVisible]);

  const handleRenameRoutine = useCallback(async () => {
    const trimmed = (renameDraft ?? '').trim();
    if (!trimmed || trimmed === routineName) {
      setRenameDraft(null);
      return;
    }
    // Pre-validate with a notice (same contract the data layer now asserts),
    // then keep the draft open on a rejected write so the user can fix it.
    const err = validateRoutineName(trimmed);
    if (err) {
      setWorkoutError(err);
      return;
    }
    setWorkoutError(null);
    try {
      await updateRoutine(routineId, { name: trimmed });
    } catch (error) {
      setWorkoutError(error instanceof Error ? error.message : 'Could not rename the routine.');
      return;
    }
    setRenameDraft(null);
    try {
      await onRenamed?.(trimmed);
    } catch (error) {
      setWorkoutError(
        error instanceof Error ? error.message : 'Could not refresh after renaming the routine.',
      );
    }
  }, [onRenamed, renameDraft, routineId, routineName]);

  // Collapse the open exercise when the modal closes, without an effect:
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) setExpandedId(null);
  }

  const handleAddExercise = async () => {
    const err = validateExerciseName(newExerciseName);
    if (err) {
      setWorkoutError(err);
      return;
    }
    setWorkoutError(null);
    try {
      const exId = await addExercise({
        routineId,
        name: newExerciseName.trim(),
        sortOrder: exercises.length + 1,
      });
      await queuedAddDefaultSet(exId);
      setNewExerciseName('');
      await refresh();
      setExpandedId(exId);
    } catch (error) {
      // The legacy free-text field lives ON this sheet, so its own alert is the
      // surface that owns the write (unlike the library picker above).
      setWorkoutError(workoutWriteFailureCopy(error, 'Could not add the exercise. Try again.'));
    }
  };

  const closePicker = () => {
    if (Platform.OS === 'ios') setPickerClosing(true);
    setPickerVisible(false);
  };

  const handleAddCatalogExercise = async (item: ExerciseCatalogItem) => {
    try {
      const exId = await addExercise({
        routineId,
        name: item.name,
        catalogExerciseId: item.id,
        modality: item.modality,
        unilateral: item.unilateral,
        supportsExternalLoad: exerciseSupportsExternalLoad(item),
        sortOrder: exercises.length + 1,
      });
      await queuedAddDefaultSet(exId);
      // Clear the previous failure only once the write landed: this picker stays
      // mounted, so a stale alert would reappear over a routine that already has
      // the exercise.
      setSheetError(null);
      closePicker();
      await refresh();
      setExpandedId(exId);
    } catch (error) {
      // The picker is the surface the user acted from; the builder's own alert
      // would be behind it.
      setSheetError(workoutWriteFailureCopy(error, 'Could not add the exercise. Try again.'));
    }
  };

  const handleCreateCustomExercise = async () => {
    if (!customName.trim()) {
      setSheetError('Custom exercise name is required.');
      return;
    }
    try {
      const id = await createCustomExercise({
        name: customName,
        primaryArea: customArea,
        equipment: customEquipment || null,
        modality: customModality,
        aliases: customAliases.split(','),
        instructions: customInstructions,
        unilateral: customUnilateral,
        supportsExternalLoad: customSupportsExternalLoad,
      });
      const created: ExerciseCatalogItem = {
        id,
        name: customName.trim(),
        primaryArea: customArea,
        secondaryAreas: [],
        equipment: customEquipment.trim() || 'other',
        modality: customModality,
        unilateral: customUnilateral,
        aliases: customAliases.split(','),
        instructions: customInstructions.trim() || undefined,
        supportsExternalLoad: customSupportsExternalLoad,
      };
      await handleAddCatalogExercise(created);
      setCustomName('');
      setCustomEquipment('');
      setCustomAliases('');
      setCustomInstructions('');
      setCustomUnilateral(false);
      setCustomSupportsExternalLoad(customModality === 'weighted_strength');
      setWorkoutError(null);
      // The create landed: drop its own failure copy too, or it would render
      // over the next time this sheet opens.
      setSheetError(null);
    } catch (error) {
      setSheetError(workoutWriteFailureCopy(error, 'Could not create exercise. Try again.'));
    }
  };

  const catalogOptions = [
    ...BUILT_IN_EXERCISES,
    ...customExercises.map((exercise): ExerciseCatalogItem => ({
      id: exercise.id,
      name: exercise.name,
      description: exercise.description ?? undefined,
      primaryArea: exercise.primary_area,
      secondaryAreas: parseCustomAreas(exercise.secondary_areas),
      equipment: exercise.equipment ?? 'other',
      modality: exercise.modality,
      unilateral: exercise.unilateral === 1,
      aliases: exercise.aliases ? parseCustomAreas(exercise.aliases) : [],
      instructions: exercise.instructions ?? undefined,
      supportsExternalLoad:
        exercise.supports_external_load === undefined
          ? exercise.modality === 'weighted_strength'
          : exercise.supports_external_load === 1,
    })),
  ];
  const pickerSearchQuery = pickerQuery.trim().toLowerCase();
  const matchesQueryAndMetadata = catalogOptions.filter((exercise) => {
    return (
      (!pickerSearchQuery ||
        buildExerciseSearchText(exercise).includes(pickerSearchQuery) ||
        getExerciseAliases(exercise).some((alias) => alias.includes(pickerSearchQuery))) &&
      (!pickerArea || exercise.primaryArea === pickerArea) &&
      (!pickerModality || exercise.modality === pickerModality)
    );
  });
  const availableEquipment = [
    ...new Set([
      ...matchesQueryAndMetadata.map((exercise) => exercise.equipment),
      ...(pickerEquipment ? [pickerEquipment] : []),
    ]),
  ].sort();
  const filteredCatalog = matchesQueryAndMetadata.filter(
    (exercise) => !pickerEquipment || exercise.equipment === pickerEquipment,
  );

  const resetPickerFilters = () => {
    setPickerQuery('');
    setPickerArea(null);
    setPickerEquipment(null);
    setPickerModality(null);
  };

  const moveExercise = async (id: string, direction: -1 | 1) => {
    const index = exercises.findIndex((exercise) => exercise.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= exercises.length) return;
    const next = [...exercises];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setExercises(next);
    await queueBuilderMutation(() =>
      surfaceBuilderFailure(() => updateExerciseOrder(next.map((exercise) => exercise.id))),
    );
    // Re-sync either way: on a rejected write the optimistic swap above must
    // not stay on screen while SQLite keeps the old order.
    await refresh();
  };

  const handleDeleteExercise = useCallback(
    async (id: string, name: string) => {
      const confirmed = await confirm({
        title: 'Remove exercise',
        message: `Remove "${name}" and all its sets?`,
        confirmLabel: 'Remove exercise',
        confirmVariant: 'danger',
      });
      if (!confirmed) return;

      await queueBuilderMutation(() => surfaceBuilderFailure(() => deleteExercise(id)));
      if (expandedId === id) setExpandedId(null);
      await refresh();
    },
    [confirm, expandedId, queueBuilderMutation, refresh, surfaceBuilderFailure],
  );

  const toggleExpanded = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <>
      <Modal
        visible={
          visible &&
          (Platform.OS !== 'ios' ||
            (!pickerPending &&
              !pickerVisible &&
              !pickerClosing &&
              !managerPending &&
              !managerVisible &&
              !managerClosing))
        }
        onClose={onClose}
        onDismiss={() => {
          if (pickerPending) {
            setPickerPending(false);
            setPickerVisible(true);
          } else if (managerPending) {
            setManagerPending(false);
            setManagerVisible(true);
          }
        }}
        title={routineName}
        scroll
        footer={
          exercises.length > 0 ? (
            <Button
              label={isStarting ? 'Starting…' : 'Start workout'}
              loading={isStarting}
              onPress={() => void handleStartWorkout()}
              color={COLOR}
            />
          ) : null
        }
      >
        {/* P15 routine-detail hero band: the Coral bright face with ink chosen
            against THAT fill (theme text is ~2.4:1 on Coral). One Coral CTA
            lives in the modal footer ("Start workout"). */}
        <View className="mb-4 rounded-2xl px-4 py-3" style={{ backgroundColor: COLOR }}>
          <Text variant="titleMd" style={{ color: heroInk }}>
            Routine builder
          </Text>
          <Text className="mt-1 text-sm" style={{ color: heroMutedInk }}>
            Add exercises, tune work and rest intervals, then start when it is ready.
          </Text>
        </View>

        <View className="mb-4">
          {renameDraft === null ? (
            <Button
              label="Rename routine"
              accessibilityLabel="Rename routine"
              variant="ghost"
              onPress={() => setRenameDraft(routineName)}
            />
          ) : (
            <View className="gap-2">
              <TextField
                label="Routine name"
                accessibilityLabel="Routine name"
                value={renameDraft}
                onChangeText={setRenameDraft}
              />
              <Button
                label="Save name"
                accessibilityLabel="Save routine name"
                color={COLOR}
                onPress={() => void handleRenameRoutine()}
              />
              <Text className="text-center text-xs" style={{ color: tokens.textMuted }}>
                Renaming only affects the routine template — completed sessions keep their history.
              </Text>
            </View>
          )}
          <Button
            label="Manage custom exercises"
            accessibilityLabel="Manage custom exercises"
            variant="ghost"
            onPress={() => {
              if (Platform.OS === 'ios') setManagerPending(true);
              else setManagerVisible(true);
            }}
          />
          <View className="mt-3">
            <ValidationError message={deleteError} />
            <Button label="Delete routine" variant="danger" onPress={() => void onDelete()} />
          </View>
        </View>

        {Platform.OS === 'web' ? (
          <View className="gap-3">
            {exercises.map((ex) => {
              const isOpen = expandedId === ex.id;
              const modality = displayModality(ex);
              const supportsExternalLoad =
                ex.supports_external_load === undefined
                  ? modality === 'weighted_strength' || modality === null
                  : ex.supports_external_load === 1;
              return (
                <Card key={ex.id} accentColor={COLOR}>
                  <View className="flex-row items-center justify-between">
                    <Pressable
                      onPress={() => toggleExpanded(ex.id)}
                      className="min-w-0 flex-1 flex-row items-center gap-2"
                      accessibilityRole="button"
                      accessibilityLabel={`Configure ${ex.name} exercise`}
                      accessibilityState={{ expanded: isOpen }}
                    >
                      <View className="min-w-0 flex-1">
                        <Text className="text-base font-medium" style={{ color: tokens.text }}>
                          {ex.name}
                        </Text>
                        <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
                          {summarizeExerciseSets(ex.sets)}
                          {modality ? ` · ${MODALITY_LABELS[modality]}` : ' · Legacy free-text'}
                        </Text>
                      </View>
                      <MaterialIcons
                        name={isOpen ? 'expand-less' : 'expand-more'}
                        size={24}
                        color={tokens.iconMuted}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDeleteExercise(ex.id, ex.name)}
                      hitSlop={8}
                      className="ml-2"
                    >
                      <Text className="text-sm" style={{ color: tokens.dangerText }}>
                        Remove
                      </Text>
                    </Pressable>
                  </View>

                  <View
                    className="mt-3 flex-row items-center justify-between border-t pt-2"
                    style={{ borderColor: tokens.border }}
                  >
                    <Text className="text-xs" style={{ color: tokens.textMuted }}>
                      Order {ex.sort_order}
                    </Text>
                    <View className="flex-row gap-3">
                      <Pressable
                        onPress={() => void moveExercise(ex.id, -1)}
                        disabled={exercises[0]?.id === ex.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${ex.name} up`}
                        className="rounded-lg px-2 py-1"
                        style={{
                          backgroundColor: tokens.surfaceElevated,
                          opacity: exercises[0]?.id === ex.id ? 0.35 : 1,
                        }}
                      >
                        <MaterialIcons
                          name="keyboard-arrow-up"
                          size={20}
                          color={tokens.textMuted}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => void moveExercise(ex.id, 1)}
                        disabled={exercises[exercises.length - 1]?.id === ex.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${ex.name} down`}
                        className="rounded-lg px-2 py-1"
                        style={{
                          backgroundColor: tokens.surfaceElevated,
                          opacity: exercises[exercises.length - 1]?.id === ex.id ? 0.35 : 1,
                        }}
                      >
                        <MaterialIcons
                          name="keyboard-arrow-down"
                          size={20}
                          color={tokens.textMuted}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {isOpen ? (
                    <View className="mt-4 border-t pt-3" style={{ borderColor: tokens.border }}>
                      <Text
                        className="mb-2 text-xs font-semibold uppercase"
                        style={{ color: tokens.textMuted }}
                      >
                        Exercise setup
                      </Text>
                      <View className="mb-2 flex-row flex-wrap">
                        {(
                          [
                            'weighted_strength',
                            'bodyweight',
                            'timed',
                            'cardio',
                          ] as WorkoutModality[]
                        ).map((option) => (
                          <PillChip
                            key={option}
                            label={MODALITY_LABELS[option]}
                            active={modality === option}
                            color={COLOR}
                            onPress={() =>
                              void queuedUpdateExercise(ex.id, {
                                modality: option,
                                catalogExerciseId: ex.catalog_exercise_id ?? null,
                                supportsExternalLoad:
                                  option === 'weighted_strength'
                                    ? true
                                    : option === 'bodyweight'
                                      ? ex.supports_external_load === 1
                                      : false,
                              }).then(refresh)
                            }
                          />
                        ))}
                      </View>
                      {modality ? (
                        <View className="mb-3 flex-row flex-wrap">
                          <PillChip
                            label="Per side"
                            active={ex.unilateral === 1}
                            color={COLOR}
                            onPress={() =>
                              void queuedUpdateExercise(ex.id, {
                                unilateral: ex.unilateral !== 1,
                              }).then(refresh)
                            }
                          />
                          <PillChip
                            label="External load"
                            active={supportsExternalLoad}
                            color={COLOR}
                            onPress={() =>
                              void queuedUpdateExercise(ex.id, {
                                supportsExternalLoad: !supportsExternalLoad,
                              }).then(refresh)
                            }
                          />
                        </View>
                      ) : null}
                      <DraftTextField
                        accessibilityLabel={`${ex.name} notes`}
                        initialValue={ex.notes ?? ''}
                        onCommit={(value) =>
                          void queuedUpdateExercise(ex.id, { notes: value }).then(refresh)
                        }
                        placeholder="Cues or setup notes"
                        className="mb-3 rounded-xl border px-3 py-2 text-sm"
                      />
                      <DraftTextField
                        accessibilityLabel={`${ex.name} superset group`}
                        initialValue={ex.superset_group ?? ''}
                        onCommit={(value) =>
                          void queuedUpdateExercise(ex.id, { supersetGroup: value }).then(refresh)
                        }
                        placeholder="Superset group (optional)"
                        className="mb-3 rounded-xl border px-3 py-2 text-sm"
                      />
                      {modality === 'weighted_strength' ||
                      modality === 'bodyweight' ||
                      modality === null ? (
                        <>
                          <Text
                            className="mb-2 text-xs font-semibold uppercase"
                            style={{ color: tokens.textMuted }}
                          >
                            Progression
                          </Text>
                          <View className="mb-2 flex-row flex-wrap">
                            {(['none', 'linear', 'double'] as WorkoutProgressionMode[]).map(
                              (option) => (
                                <PillChip
                                  key={option}
                                  label={
                                    option === 'none'
                                      ? 'Manual'
                                      : option === 'double'
                                        ? 'Double'
                                        : 'Linear'
                                  }
                                  active={(ex.progression_mode ?? 'none') === option}
                                  color={COLOR}
                                  onPress={() =>
                                    void queuedUpdateExercise(ex.id, {
                                      progressionMode: option,
                                    }).then(refresh)
                                  }
                                />
                              ),
                            )}
                          </View>
                          <View className="flex-row gap-2">
                            <View className="min-w-0 flex-1">
                              <DraftTextField
                                accessibilityLabel={`${ex.name} progression increment`}
                                initialValue={
                                  ex.progression_increment == null
                                    ? ''
                                    : String(ex.progression_increment)
                                }
                                onCommit={(value) => {
                                  const parsed = parseNumericInput(value, { allowDecimal: true });
                                  void queuedUpdateExercise(ex.id, {
                                    progressionIncrement:
                                      parsed !== null && parsed > 0 ? parsed : null,
                                  }).then(refresh);
                                }}
                                placeholder="Load + (kg)"
                                keyboardType="decimal-pad"
                              />
                            </View>
                            <View className="min-w-0 flex-1">
                              <DraftTextField
                                accessibilityLabel={`${ex.name} minimum reps`}
                                initialValue={
                                  ex.progression_min_reps == null
                                    ? ''
                                    : String(ex.progression_min_reps)
                                }
                                onCommit={(value) => {
                                  const parsed = parseNumericInput(value);
                                  void queuedUpdateExercise(ex.id, {
                                    progressionMinReps:
                                      parsed !== null && parsed > 0 ? parsed : null,
                                  }).then(refresh);
                                }}
                                placeholder="Min reps"
                                keyboardType="number-pad"
                              />
                            </View>
                            <View className="min-w-0 flex-1">
                              <DraftTextField
                                accessibilityLabel={`${ex.name} maximum reps`}
                                initialValue={
                                  ex.progression_max_reps == null
                                    ? ''
                                    : String(ex.progression_max_reps)
                                }
                                onCommit={(value) => {
                                  const parsed = parseNumericInput(value);
                                  void queuedUpdateExercise(ex.id, {
                                    progressionMaxReps:
                                      parsed !== null && parsed > 0 ? parsed : null,
                                  }).then(refresh);
                                }}
                                placeholder="Max reps"
                                keyboardType="number-pad"
                              />
                            </View>
                          </View>
                        </>
                      ) : null}
                      {ex.sets.map((set) => (
                        <View key={set.id} className="mb-4">
                          <Text
                            className="mb-2 text-xs font-medium"
                            style={{ color: tokens.textMuted }}
                          >
                            Set {set.set_number}
                          </Text>
                          <DraftNumberField
                            label="Active (seconds)"
                            initialValue={String(set.active_seconds)}
                            onCommit={async (v) => {
                              const next = Math.round(Number(v.trim()));
                              if (!Number.isFinite(next)) return;
                              const timingErr = validateSetTiming(next, set.rest_seconds);
                              if (timingErr) {
                                setWorkoutError(timingErr);
                                return;
                              }
                              setWorkoutError(null);
                              try {
                                await queuedUpdateSet(set.id, { activeSeconds: next });
                              } catch (error) {
                                setWorkoutError(
                                  error instanceof Error
                                    ? error.message
                                    : 'Could not update the set.',
                                );
                                return;
                              }
                              void refresh();
                            }}
                            min={5}
                            max={3600}
                          />
                          <DraftNumberField
                            label="Rest (seconds, 0 = no rest)"
                            initialValue={String(set.rest_seconds)}
                            onCommit={async (v) => {
                              const next = Math.round(Number(v.trim()));
                              if (!Number.isFinite(next)) return;
                              const timingErr = validateSetTiming(set.active_seconds, next);
                              if (timingErr) {
                                setWorkoutError(timingErr);
                                return;
                              }
                              setWorkoutError(null);
                              try {
                                await queuedUpdateSet(set.id, { restSeconds: next });
                              } catch (error) {
                                setWorkoutError(
                                  error instanceof Error
                                    ? error.message
                                    : 'Could not update the set.',
                                );
                                return;
                              }
                              void refresh();
                            }}
                            min={0}
                            max={1800}
                          />
                          {modality === 'weighted_strength' ||
                          modality === 'bodyweight' ||
                          modality === null ? (
                            // Each web stepper needs room for two 44px buttons
                            // and a readable input. Wrap the pair on phones.
                            <View className="flex-row flex-wrap gap-2">
                              <View className="min-w-[180px] flex-1">
                                <DraftNumberField
                                  label="Target reps min"
                                  initialValue={
                                    set.target_reps_min == null ? '' : String(set.target_reps_min)
                                  }
                                  onCommit={(value) =>
                                    void queuedUpdateSetPrescription(set.id, {
                                      targetRepsMin: value ? Number(value) : null,
                                    }).then(refresh)
                                  }
                                  min={1}
                                  max={200}
                                  placeholder="—"
                                />
                              </View>
                              <View className="min-w-[180px] flex-1">
                                <DraftNumberField
                                  label="Target reps max"
                                  initialValue={
                                    set.target_reps_max == null ? '' : String(set.target_reps_max)
                                  }
                                  onCommit={(value) =>
                                    void queuedUpdateSetPrescription(set.id, {
                                      targetRepsMax: value ? Number(value) : null,
                                    }).then(refresh)
                                  }
                                  min={1}
                                  max={200}
                                  placeholder="—"
                                />
                              </View>
                            </View>
                          ) : null}
                          {modality === 'cardio' ? (
                            <View className="flex-row gap-2">
                              <View className="min-w-0 flex-1">
                                <DraftTextField
                                  accessibilityLabel="Target distance"
                                  initialValue={
                                    set.target_distance == null ? '' : String(set.target_distance)
                                  }
                                  onCommit={(value) =>
                                    void queuedUpdateSetPrescription(set.id, {
                                      targetDistance: parseNumericInput(value, {
                                        allowDecimal: true,
                                      }),
                                    }).then(refresh)
                                  }
                                  placeholder="Distance"
                                  keyboardType="decimal-pad"
                                />
                              </View>
                              <View className="min-w-0 flex-1">
                                <DraftTextField
                                  accessibilityLabel="Target pace"
                                  initialValue={
                                    set.target_pace == null ? '' : String(set.target_pace)
                                  }
                                  onCommit={(value) =>
                                    void queuedUpdateSetPrescription(set.id, {
                                      targetPace: parseNumericInput(value, { allowDecimal: true }),
                                    }).then(refresh)
                                  }
                                  placeholder="Pace / speed"
                                  keyboardType="decimal-pad"
                                />
                              </View>
                            </View>
                          ) : null}
                          {modality === 'weighted_strength' || modality === 'bodyweight' ? (
                            <DraftTextField
                              accessibilityLabel="Target load"
                              initialValue={set.target_load == null ? '' : String(set.target_load)}
                              onCommit={(value) =>
                                void queuedUpdateSetPrescription(set.id, {
                                  targetLoad: parseNumericInput(value, { allowDecimal: true }),
                                }).then(refresh)
                              }
                              placeholder={
                                modality === 'bodyweight'
                                  ? 'Additional load (optional)'
                                  : 'Target load (optional)'
                              }
                              keyboardType="decimal-pad"
                              className="mb-3 rounded-xl border px-3 py-2 text-sm"
                            />
                          ) : null}
                          {modality === 'timed' || modality === 'cardio' ? (
                            <DraftNumberField
                              label="Target duration (seconds)"
                              initialValue={
                                set.target_duration_seconds == null
                                  ? ''
                                  : String(set.target_duration_seconds)
                              }
                              onCommit={(value) =>
                                void queuedUpdateSetPrescription(set.id, {
                                  targetDurationSeconds: value ? Number(value) : null,
                                }).then(refresh)
                              }
                              min={5}
                              max={3600}
                              placeholder={String(set.active_seconds)}
                            />
                          ) : null}
                          {ex.sets.length > 1 ? (
                            <Pressable
                              onPress={async () => {
                                await queuedDeleteSet(set.id);
                                void refresh();
                              }}
                              className="self-end"
                              hitSlop={8}
                            >
                              <Text className="text-sm" style={{ color: tokens.textMuted }}>
                                Remove set
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      ))}
                      <Pressable
                        onPress={async () => {
                          await queuedAddDefaultSet(ex.id);
                          void refresh();
                        }}
                      >
                        <Text className="text-xs text-workout">+ Add set</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : (
          // The native list renders as a plain map of the same cards: the old
          // DraggableFlatList wrapper swallowed every pan inside the modal's
          // ScrollView on iOS (run 38838647812 — six swipes over the form all
          // settled `isScreenStatic = true`, leaving the lower fields
          // unreachable and clip-edge taps landing on the Dismiss scrim, which
          // is exactly what the gym-v2 flows kept tripping). Reorder stays
          // fully accessible through each card's Move up / Move down actions.
          <View>
            {exercises.map((item, index) => (
              <View key={item.id} style={index > 0 ? { marginTop: 12 } : undefined}>
                <RoutineExerciseCard
                  exercise={item}
                  firstExerciseId={exercises[0]?.id}
                  lastExerciseId={exercises[exercises.length - 1]?.id}
                  isOpen={expandedId === item.id}
                  isActive={false}
                  onToggle={toggleExpanded}
                  onDelete={handleDeleteExercise}
                  onMove={moveExercise}
                  onUpdateExercise={queuedUpdateExercise}
                  onUpdateSet={queuedUpdateSet}
                  onUpdateSetPrescription={queuedUpdateSetPrescription}
                  onDeleteSet={queuedDeleteSet}
                  onAddDefaultSet={queuedAddDefaultSet}
                  onRefresh={refresh}
                  onError={setWorkoutError}
                />
              </View>
            ))}
          </View>
        )}

        <View className="mt-6">
          <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
            Add exercise
          </Text>
          <Text className="mb-3 text-sm" style={{ color: tokens.textMuted }}>
            Pick a built-in/custom exercise for rich prescriptions, or keep using a legacy free-text
            name when you need a one-off movement.
          </Text>
          <ValidationError message={workoutError} />
          <Button
            label="Choose from exercise library"
            variant="ghost"
            onPress={() => {
              setWorkoutError(null);
              setSheetError(null);
              // iOS cannot present a second RN Modal until the first has
              // finished dismissing. Keep the routine sheet hidden until the
              // library closes, then bring it back for prescription editing.
              if (Platform.OS === 'ios') setPickerPending(true);
              else setPickerVisible(true);
            }}
          />
          <Text className="my-3 text-center text-xs" style={{ color: tokens.textMuted }}>
            or add a legacy free-text exercise
          </Text>
          <View className="flex-row gap-2">
            <TextInput
              value={newExerciseName}
              onChangeText={(t) => {
                setWorkoutError(null);
                setNewExerciseName(t);
              }}
              accessibilityLabel="Exercise name"
              placeholder="e.g. Rows, Curls, Push-ups"
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{
                borderColor: tokens.border,
                backgroundColor: tokens.surfaceElevated,
                color: tokens.text,
              }}
              onSubmitEditing={handleAddExercise}
              returnKeyType="done"
              placeholderTextColor={tokens.textMuted}
            />
            <Button label="Add" onPress={handleAddExercise} color={COLOR} />
          </View>
        </View>

        {exercises.length > 0 && onUseAsTemplate ? (
          <View className="mt-3">
            <Button
              label="Use as template (duplicate)"
              variant="ghost"
              onPress={() => {
                void Promise.resolve(onUseAsTemplate()).catch((error) => {
                  // A failed duplication must be visible in this dialog — the
                  // copy is atomic, so a rejection means nothing was created
                  // and the user gets no feedback otherwise.
                  setWorkoutError(
                    error instanceof Error ? error.message : 'Could not duplicate the routine.',
                  );
                });
              }}
            />
            <Text className="mt-1 text-center text-xs" style={{ color: tokens.textMuted }}>
              Creates “{routineName} (copy)” with the same exercises and sets.
            </Text>
          </View>
        ) : null}
      </Modal>
      <Modal
        visible={pickerVisible}
        onClose={closePicker}
        onDismiss={() => setPickerClosing(false)}
        title="Exercise library"
        scroll
      >
        <ValidationError message={sheetError} />
        <TextField
          label="Search exercises"
          accessibilityLabel="Exercise library search"
          value={pickerQuery}
          onChangeText={setPickerQuery}
          placeholder="Bench, squat, cardio…"
        />
        <Text className="mb-2 text-xs font-semibold uppercase" style={{ color: tokens.textMuted }}>
          Body area
        </Text>
        <View className="mb-2 flex-row flex-wrap">
          {[
            'all',
            'chest',
            'back',
            'shoulders',
            'arms',
            'quads',
            'hamstrings',
            'glutes',
            'calves',
            'core',
            'full-body',
            'cardio',
          ].map((area) => (
            <PillChip
              key={area}
              label={area === 'all' ? 'All' : area}
              active={(pickerArea ?? 'all') === area}
              color={COLOR}
              onPress={() => setPickerArea(area === 'all' ? null : area)}
            />
          ))}
        </View>
        <Text className="mb-2 text-xs font-semibold uppercase" style={{ color: tokens.textMuted }}>
          Equipment
        </Text>
        <View className="mb-2 flex-row flex-wrap">
          {['all', ...availableEquipment].map((equipment) => (
            <PillChip
              key={equipment}
              label={equipment === 'all' ? 'All' : equipment}
              active={(pickerEquipment ?? 'all') === equipment}
              color={COLOR}
              onPress={() => setPickerEquipment(equipment === 'all' ? null : equipment)}
            />
          ))}
        </View>
        <Text className="mb-2 text-xs font-semibold uppercase" style={{ color: tokens.textMuted }}>
          Modality
        </Text>
        <View className="mb-3 flex-row flex-wrap">
          <PillChip
            label="All"
            active={pickerModality === null}
            color={COLOR}
            onPress={() => setPickerModality(null)}
          />
          {(['weighted_strength', 'bodyweight', 'timed', 'cardio'] as WorkoutModality[]).map(
            (modalityOption) => (
              <PillChip
                key={modalityOption}
                label={MODALITY_LABELS[modalityOption]}
                active={pickerModality === modalityOption}
                color={COLOR}
                onPress={() => setPickerModality(modalityOption)}
              />
            ),
          )}
        </View>
        <View className="gap-2">
          {filteredCatalog.length > 0 ? (
            filteredCatalog.map((item) => (
              <Pressable
                key={item.id}
                // The builder queue is read only when this user event fires,
                // never while the component renders.
                // eslint-disable-next-line react-hooks/refs -- event handler reads the queued mutation on press
                onPress={() => void handleAddCatalogExercise(item)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${item.name}`}
                className="rounded-2xl border px-4 py-3"
                style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
              >
                <View className="flex-row items-center justify-between gap-3">
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
                      {item.name}
                    </Text>
                    <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
                      {MODALITY_LABELS[item.modality]} · {item.primaryArea} · {item.equipment}
                    </Text>
                  </View>
                  <MaterialIcons name="add-circle-outline" size={22} color={COLOR} />
                </View>
              </Pressable>
            ))
          ) : (
            <>
              <EmptyStateCard
                accentColor={COLOR}
                className="mb-0"
                title="No matching exercises"
                description={
                  pickerQuery.trim()
                    ? `Nothing matches “${pickerQuery.trim()}”. Try another search or reset the filters.`
                    : 'These filters do not match any exercise. Reset them or create a custom exercise.'
                }
                icon={<MaterialIcons name="search-off" size={24} color={COLOR} />}
              />
              <Button
                label="Reset filters"
                accessibilityLabel="Reset exercise filters"
                variant="ghost"
                onPress={resetPickerFilters}
              />
            </>
          )}
        </View>
        <View className="mt-5 border-t pt-4" style={{ borderColor: tokens.border }}>
          <Text className="mb-1 text-sm font-semibold" style={{ color: tokens.text }}>
            Create custom exercise
          </Text>
          <Text className="mb-3 text-xs" style={{ color: tokens.textMuted }}>
            Custom exercises stay on this account and are included in backup/restore.
          </Text>
          <TextField
            label="Name"
            accessibilityLabel="Custom exercise name"
            value={customName}
            onChangeText={setCustomName}
            placeholder="Cable press variation"
          />
          <TextField
            label="Primary body area"
            accessibilityLabel="Custom exercise primary area"
            value={customArea}
            onChangeText={setCustomArea}
            placeholder="chest"
          />
          <TextField
            label="Equipment"
            accessibilityLabel="Custom exercise equipment"
            value={customEquipment}
            onChangeText={setCustomEquipment}
            placeholder="cable, barbell, none"
          />
          <TextField
            label="Search aliases (comma separated)"
            accessibilityLabel="Custom exercise aliases"
            value={customAliases}
            onChangeText={setCustomAliases}
            placeholder="close grip, narrow press"
          />
          <TextField
            label="Instructions (optional)"
            accessibilityLabel="Custom exercise instructions"
            value={customInstructions}
            onChangeText={setCustomInstructions}
            placeholder="Short user-authored setup cue"
          />
          <View className="mb-2 flex-row flex-wrap">
            {(['weighted_strength', 'bodyweight', 'timed', 'cardio'] as WorkoutModality[]).map(
              (modalityOption) => (
                <PillChip
                  key={modalityOption}
                  label={MODALITY_LABELS[modalityOption]}
                  active={customModality === modalityOption}
                  color={COLOR}
                  onPress={() => {
                    setCustomModality(modalityOption);
                    if (modalityOption !== 'bodyweight' && modalityOption !== 'weighted_strength') {
                      setCustomSupportsExternalLoad(false);
                    } else if (modalityOption === 'weighted_strength') {
                      setCustomSupportsExternalLoad(true);
                    }
                  }}
                />
              ),
            )}
          </View>
          <View className="mb-3 flex-row flex-wrap">
            <PillChip
              label="Per side"
              active={customUnilateral}
              color={COLOR}
              onPress={() => setCustomUnilateral((value) => !value)}
            />
            <PillChip
              label="External load"
              active={customSupportsExternalLoad}
              color={COLOR}
              onPress={() => setCustomSupportsExternalLoad((value) => !value)}
            />
          </View>
          <Button
            label="Create and add"
            onPress={() => void handleCreateCustomExercise()}
            color={COLOR}
          />
        </View>
      </Modal>
      <CustomExerciseManagerModal
        visible={managerVisible}
        onClose={() => {
          if (Platform.OS === 'ios') setManagerClosing(true);
          setManagerVisible(false);
        }}
        onDismiss={() => setManagerClosing(false)}
        onChanged={() => {
          void listCustomExercises()
            .then(setCustomExercises)
            .catch(() => setCustomExercises([]));
        }}
      />
      {confirmationDialog}
    </>
  );
}
