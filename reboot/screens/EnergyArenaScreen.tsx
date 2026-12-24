import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootData, type LoggedArenaSet } from '@/reboot/store/useRebootData';
import { useRebootSession } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { STUDIO_ART } from '@/reboot/assets';
import {
  GlossyProgressBar,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  BODY_PART_FILTERS,
  DIFFICULTY_FILTERS,
  EQUIPMENT_FILTER_GROUPS,
  EXERCISE_LIBRARY,
  MUSCLE_LABELS,
  STYLE_FILTERS,
  filterExerciseLibrary,
  findExerciseDemoByName,
  type BodyPartCategory,
  type ExerciseDemoEntry,
  type ExerciseDifficulty,
  type TrainingStyle,
} from '@/reboot/workout/exerciseLibrary';
import { ExerciseDemoStage } from '@/reboot/workout/ExerciseDemoStage';

const STARTER_ROUTINES = [
  {
    name: 'Upper Body Ignite',
    description: 'Press, pull & sculpted shoulder stability in 35m',
    goalTag: 'Strength',
    exercises: [
      'Incline Dumbbell Press',
      'Single-Arm Cable Row',
      'Overhead Arnold Press',
      'Weighted Chin-Ups',
    ],
  },
  {
    name: 'Full Body Kinetic',
    description: '4 explosive compound movements for total power',
    goalTag: 'Power',
    exercises: [
      'Barbell Back Squat',
      'Romanian Deadlift',
      'Dumbbell Bench Press',
      'Hanging Leg Raises',
    ],
  },
  {
    name: 'Sunlit Mobility Flow',
    description: 'Unlock hips, thoracic spine & deep core control',
    goalTag: 'Mobility',
    exercises: [
      'World’s Greatest Stretch',
      'Kettlebell Swings',
      'Hollow Body Hold',
      'Glute Bridge March',
    ],
  },
];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EnergyArenaScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const session = useRebootSession();
  const { activeDestination } = useAppNavigation();
  const { playSound, triggerBurst, showError, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const isNarrow = width <= 420;

  const {
    activeRoutine,
    workoutStartedAtMs,
    workoutElapsedSec: elapsedSec,
    workoutRestSec: restSec,
    workoutLiveSets: liveSets,
    workoutSessionUnit,
    expandedDemoExId,
    setExpandedDemoExId,
    startWorkoutSession: startSession,
    cancelWorkoutSession,
    toggleWorkoutSet: toggleSet,
    updateWorkoutSetField: updateSetField,
    addWorkoutSetRow: addSetRow,
    adjustWorkoutRest,
    skipWorkoutRest,
  } = session;

  const [finishing, setFinishing] = useState(false);
  const finishingRef = useRef(false);
  const demoStagePaused =
    finishing || activeDestination === 'settings' || activeDestination === 'assistant';
  const [creatingRoutine, setCreatingRoutine] = useState(false);
  const creatingRef = useRef(false);
  const [installingStarters, setInstallingStarters] = useState(false);
  const [confirmDeleteRoutineId, setConfirmDeleteRoutineId] = useState<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  // Arena home tab: Routines Deck vs 3D Form Library
  const [arenaTab, setArenaTab] = useState<'routines' | 'library'>('routines');
  const [selectedDemo, setSelectedDemo] = useState<ExerciseDemoEntry>(EXERCISE_LIBRARY[0]);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryBodyPart, setLibraryBodyPart] = useState<'all' | BodyPartCategory>('all');
  const [libraryEquipmentGroup, setLibraryEquipmentGroup] =
    useState<(typeof EQUIPMENT_FILTER_GROUPS)[number]['id']>('all');
  const [libraryDifficulty, setLibraryDifficulty] = useState<'All' | ExerciseDifficulty>('All');
  const [libraryStyle, setLibraryStyle] = useState<'All' | TrainingStyle>('All');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);
  const [builderSearch, setBuilderSearch] = useState('');

  const bodyPartCounts = useMemo(() => {
    const counts: Record<string, number> = { all: EXERCISE_LIBRARY.length };
    for (const ex of EXERCISE_LIBRARY) {
      counts[ex.bodyPart] = (counts[ex.bodyPart] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredLibrary = useMemo(
    () =>
      filterExerciseLibrary({
        query: libraryQuery,
        bodyPart: libraryBodyPart,
        equipmentGroup: libraryEquipmentGroup,
        difficulty: libraryDifficulty,
        trainingStyle: libraryStyle,
      }),
    [libraryQuery, libraryBodyPart, libraryEquipmentGroup, libraryDifficulty, libraryStyle],
  );

  const activeExtraFilterCount =
    (libraryEquipmentGroup !== 'all' ? 1 : 0) +
    (libraryDifficulty !== 'All' ? 1 : 0) +
    (libraryStyle !== 'All' ? 1 : 0);

  const hasAnyFilter =
    libraryQuery.trim().length > 0 || libraryBodyPart !== 'all' || activeExtraFilterCount > 0;

  const clearLibraryFilters = () => {
    setLibraryQuery('');
    setLibraryBodyPart('all');
    setLibraryEquipmentGroup('all');
    setLibraryDifficulty('All');
    setLibraryStyle('All');
    setVisibleCount(24);
  };

  const selectedFilteredIdx = useMemo(
    () => filteredLibrary.findIndex((item) => item.id === selectedDemo.id),
    [filteredLibrary, selectedDemo.id],
  );

  const stepSelectedExercise = (delta: -1 | 1) => {
    const list = filteredLibrary.length > 0 ? filteredLibrary : EXERCISE_LIBRARY;
    const curIdx = list.findIndex((item) => item.id === selectedDemo.id);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + delta + list.length) % list.length;
    setSelectedDemo(list[nextIdx]);
  };

  const builderSuggestions = useMemo(() => {
    const q = builderSearch.trim();
    if (!q) return EXERCISE_LIBRARY.slice(0, 8);
    return filterExerciseLibrary({ query: q }).slice(0, 8);
  }, [builderSearch]);

  // Custom routine modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const newTag = 'Strength';
  const [newExercises, setNewExercises] = useState(
    'Barbell Bench Press, Barbell Back Squat, Pull-Up',
  );
  const [createError, setCreateError] = useState<string | null>(null);

  const openExerciseInFormStudio = (exerciseName: string) => {
    const matched = findExerciseDemoByName(exerciseName);
    if (!matched) {
      showError(
        'No 3D demo available',
        `“${exerciseName}” is a custom movement with no 3D form demo.`,
      );
      return;
    }
    playSound('pop');
    setSelectedDemo(matched);
    setArenaTab('library');
  };

  const addDemoExerciseToBuilder = (demo: ExerciseDemoEntry) => {
    setNewExercises((prev) => {
      const list = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.some((item) => item.toLowerCase() === demo.name.toLowerCase())) {
        return prev;
      }
      return [...list, demo.name].join(', ');
    });
    setCreateError(null);
    setCreateOpen(true);
  };

  const sessionStats = useMemo(() => {
    let done = 0;
    let total = 0;
    let volume = 0;
    const modalityByEx = new Map(
      (activeRoutine?.exercises ?? []).map((ex) => [ex.id, ex.modality ?? 'weighted_strength']),
    );
    Object.entries(liveSets).forEach(([exId, rows]) => {
      const modality = modalityByEx.get(exId) ?? 'weighted_strength';
      rows.forEach((r) => {
        total++;
        if (r.completed) {
          done++;
          if (modality === 'weighted_strength') {
            volume += r.weight * r.reps;
          }
        }
      });
    });
    return { done, total, volume };
  }, [liveSets, activeRoutine]);

  const finishWorkout = async () => {
    if (!activeRoutine || finishingRef.current) return;
    if (sessionStats.done === 0) {
      showError('No sets completed', 'Check off at least one completed set before finishing.');
      return;
    }
    finishingRef.current = true;
    setFinishing(true);
    try {
      const completedByEx: Record<string, number> = {};
      const setsByEx: Record<string, LoggedArenaSet[]> = {};
      for (const [exId, rows] of Object.entries(liveSets)) {
        completedByEx[exId] = rows.filter((r) => r.completed).length;
        setsByEx[exId] = rows.map((r) => ({
          setNumber: r.setNumber,
          weight: r.weight,
          reps: r.reps,
          durationSeconds: r.durationSeconds,
          weightUnit: r.weightUnit,
          completed: r.completed,
        }));
      }
      const routineName = activeRoutine.name;
      const doneCount = sessionStats.done;
      const vol = sessionStats.volume;
      const dur = Math.max(1, elapsedSec);

      await data.completeWorkout({
        routine: activeRoutine,
        durationSeconds: dur,
        startedAtIso:
          workoutStartedAtMs !== null ? new Date(workoutStartedAtMs).toISOString() : undefined,
        completedSetsByExercise: completedByEx,
        setsByExercise: setsByEx,
      });
      cancelWorkoutSession();
      triggerMilestone({
        title: `${routineName} Crushed!`,
        subtitle:
          vol > 0
            ? `${doneCount} ${doneCount === 1 ? 'set' : 'sets'} completed • ${vol.toLocaleString()} ${workoutSessionUnit} moved in ${formatClock(dur)}.`
            : `${doneCount} ${doneCount === 1 ? 'set' : 'sets'} completed in ${formatClock(dur)}.`,
        xp: 0,
        badgeKind: 'mover',
        accentColor: '#CAF63A',
        ctaLabel: 'Lock In Gains',
      });
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not save your workout session.');
      showError('Workout save failed', msg);
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  const handleCreateRoutine = async () => {
    if (!newName.trim() || creatingRef.current) return;
    setCreateError(null);
    creatingRef.current = true;
    setCreatingRoutine(true);
    try {
      const exList = newExercises
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanName = newName.trim();
      await data.createRoutineWithExercises({
        name: cleanName,
        description: newDesc.trim() || 'Custom studio strength program',
        goalTag: newTag,
        exercises: exList.length > 0 ? exList : ['Push-Ups', 'Squats', 'Plank'],
      });
      playSound('celebrate');
      triggerBurst({
        title: 'Routine built!',
        subtitle: cleanName,
        color: palette.coral,
      });
      setNewName('');
      setNewDesc('');
      setCreateError(null);
      setCreateOpen(false);
    } catch (err) {
      const msg = getSaveFailureMessage(
        err,
        'Could not save routine. Check routine and exercise names.',
      );
      setCreateError(msg);
      showError('Routine not saved', msg);
    } finally {
      creatingRef.current = false;
      setCreatingRoutine(false);
    }
  };

  // =========================================================================
  // LIVE ACTIVE WORKOUT MODE (Train Fitness / openGym high-contrast telemetry)
  // =========================================================================
  if (activeRoutine) {
    const setRatio = sessionStats.total > 0 ? sessionStats.done / sessionStats.total : 0;
    return (
      <View style={{ gap: 18 }}>
        {/* STICKY OBSIDIAN LIVE TELEMETRY BAR */}
        <TactileCard variant="darkStage" style={{ padding: 22, gap: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View
                  style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: '#CAF63A' }}
                />
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: '#CAF63A',
                  }}
                >
                  LIVE SESSION
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 26,
                  color: '#FFFFFF',
                  marginTop: 2,
                }}
              >
                {activeRoutine.name}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="sm"
                disabled={finishing}
                onPress={() => {
                  playSound('tap');
                  if (sessionStats.done > 0 || elapsedSec >= 10) {
                    setConfirmCancelOpen(true);
                  } else {
                    cancelWorkoutSession();
                  }
                }}
              />
              <TactileButton
                label={finishing ? 'Saving...' : 'Finish Workout'}
                icon="checkmark-done"
                tone="volt"
                size="md"
                disabled={finishing || sessionStats.done === 0}
                onPress={() => void finishWorkout()}
              />
            </View>
          </View>

          {/* Telemetry Counters */}
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <View
              style={{
                flex: 1,
                minWidth: 110,
                padding: 12,
                borderRadius: 16,
                backgroundColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 10,
                  color: 'rgba(255,255,255,0.55)',
                }}
              >
                ELAPSED
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 24,
                  color: '#FFFFFF',
                  marginTop: 2,
                }}
              >
                {formatClock(elapsedSec)}
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 110,
                padding: 12,
                borderRadius: 16,
                backgroundColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 10,
                  color: 'rgba(255,255,255,0.55)',
                }}
              >
                SETS DONE
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 24,
                  color: '#CAF63A',
                  marginTop: 2,
                }}
              >
                {sessionStats.done}/{sessionStats.total}
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 110,
                padding: 12,
                borderRadius: 16,
                backgroundColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 10,
                  color: 'rgba(255,255,255,0.55)',
                }}
              >
                VOLUME
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 24,
                  color: '#FF5B45',
                  marginTop: 2,
                }}
              >
                {sessionStats.volume.toLocaleString()}{' '}
                <Text style={{ fontSize: 13 }}>{workoutSessionUnit}</Text>
              </Text>
            </View>
          </View>

          <GlossyProgressBar
            ratio={setRatio}
            color="#CAF63A"
            trackColor="rgba(255,255,255,0.1)"
            height={10}
          />

          {/* LIVE AUTO REST TIMER BAR (Train Fitness inspired!) */}
          {restSec > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                borderRadius: 16,
                backgroundColor: 'rgba(255, 91, 69, 0.18)',
                borderWidth: 1,
                borderColor: 'rgba(255, 91, 69, 0.45)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="hourglass" size={18} color="#FF5B45" />
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 18,
                    color: '#FFFFFF',
                  }}
                >
                  REST {formatClock(restSec)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add 15 seconds rest"
                  onPress={() => adjustWorkoutRest(15)}
                  style={[
                    {
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 99,
                      backgroundColor: 'rgba(255,255,255,0.14)',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 12,
                      color: '#FFFFFF',
                    }}
                  >
                    +15s
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Skip rest timer"
                  onPress={skipWorkoutRest}
                  style={[
                    {
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 99,
                      backgroundColor: '#FF5B45',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '800',
                      fontSize: 12,
                      color: '#FFFFFF',
                    }}
                  >
                    Skip
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </TactileCard>

        {/* EXERCISE SET LOGGER CARDS */}
        {activeRoutine.exercises.map((ex, exIdx) => {
          const rows = liveSets[ex.id] ?? [];
          const demoOpen = expandedDemoExId === ex.id;
          const resolvedDemo = findExerciseDemoByName(ex.name);
          const modality = ex.modality ?? 'weighted_strength';
          const isTimed = modality === 'timed';
          const isBodyweight = modality === 'bodyweight';
          return (
            <TactileCard
              key={ex.id}
              variant="raised"
              style={{ padding: isNarrow ? 12 : 20, gap: 14 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: palette.coralSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 13,
                        color: palette.coral,
                      }}
                    >
                      {exIdx + 1}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 19,
                      color: palette.ink,
                    }}
                  >
                    {ex.name}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {resolvedDemo ? (
                    <TactileButton
                      label={demoOpen ? 'Hide Demo' : '3D Form'}
                      icon="cube-outline"
                      tone={demoOpen ? 'coral' : 'surface'}
                      size="sm"
                      onPress={() => {
                        playSound('tap');
                        setExpandedDemoExId((prev) => (prev === ex.id ? null : ex.id));
                      }}
                    />
                  ) : null}
                  <TactileButton
                    label="+ Set"
                    tone="surface"
                    size="sm"
                    onPress={() => addSetRow(ex.id)}
                  />
                </View>
              </View>

              {demoOpen && resolvedDemo ? (
                <ExerciseDemoStage
                  exercise={resolvedDemo}
                  compact
                  paused={demoStagePaused}
                  onClose={() => setExpandedDemoExId(null)}
                />
              ) : null}

              {/* Modality-aware Column Labels (P14) */}
              <View
                style={{
                  flexDirection: 'row',
                  paddingHorizontal: isNarrow ? 6 : 8,
                  gap: isNarrow ? 4 : 8,
                }}
              >
                <Text
                  style={{
                    width: isNarrow ? 24 : 36,
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: isNarrow ? 10 : 11,
                    color: palette.inkMuted,
                  }}
                >
                  SET
                </Text>
                {!isTimed && !isBodyweight ? (
                  <Text
                    style={{
                      flex: isNarrow ? 1.2 : 1,
                      textAlign: 'center',
                      fontFamily: SANS_FONT,
                      fontWeight: '800',
                      fontSize: isNarrow ? 10 : 11,
                      color: palette.inkMuted,
                    }}
                  >
                    WEIGHT ({workoutSessionUnit.toUpperCase()})
                  </Text>
                ) : null}
                <Text
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: isNarrow ? 10 : 11,
                    color: palette.inkMuted,
                  }}
                >
                  {isTimed ? 'SECONDS' : 'REPS'}
                </Text>
                <Text
                  style={{
                    width: isNarrow ? 44 : 52,
                    textAlign: 'center',
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: isNarrow ? 10 : 11,
                    color: palette.inkMuted,
                  }}
                >
                  DONE
                </Text>
              </View>

              <View style={{ gap: 8 }}>
                {rows.map((row, rIdx) => (
                  <View
                    key={row.setNumber}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: isNarrow ? 4 : 8,
                      paddingHorizontal: isNarrow ? 6 : 8,
                      paddingVertical: 8,
                      borderRadius: 15,
                      backgroundColor: row.completed ? palette.greenSoft : palette.surfaceSubtle,
                      borderWidth: 1.5,
                      borderColor: row.completed ? `${palette.green}55` : 'transparent',
                    }}
                  >
                    <View
                      style={{
                        width: isNarrow ? 24 : 36,
                        height: isNarrow ? 28 : 36,
                        borderRadius: isNarrow ? 8 : 11,
                        backgroundColor: palette.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: isNarrow ? 12 : 14,
                          color: palette.ink,
                        }}
                      >
                        {row.setNumber}
                      </Text>
                    </View>

                    {/* Weight Stepper (weighted strength only — P14) */}
                    {!isTimed && !isBodyweight ? (
                      <View
                        style={{
                          flex: isNarrow ? 1.2 : 1,
                          minWidth: 0,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: isNarrow ? 2 : 6,
                        }}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease weight for set ${row.setNumber}`}
                          onPress={() => updateSetField(ex.id, rIdx, 'weight', -2.5)}
                          style={{
                            width: isNarrow ? 26 : 28,
                            height: 28,
                            borderRadius: 8,
                            backgroundColor: palette.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Ionicons name="remove" size={14} color={palette.inkSoft} />
                        </Pressable>
                        <Text
                          numberOfLines={1}
                          style={{
                            minWidth: isNarrow ? 46 : 44,
                            textAlign: 'center',
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: isNarrow ? 13 : 16,
                            color: palette.ink,
                            flexShrink: 0,
                          }}
                        >
                          {row.weight}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Increase weight for set ${row.setNumber}`}
                          onPress={() => updateSetField(ex.id, rIdx, 'weight', 2.5)}
                          style={{
                            width: isNarrow ? 26 : 28,
                            height: 28,
                            borderRadius: 8,
                            backgroundColor: palette.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Ionicons name="add" size={14} color={palette.inkSoft} />
                        </Pressable>
                      </View>
                    ) : null}

                    {/* Reps or Duration Stepper (P14) */}
                    <View
                      style={{
                        flex: 1,
                        minWidth: 0,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: isNarrow ? 2 : 6,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          isTimed
                            ? `Decrease duration for set ${row.setNumber}`
                            : `Decrease reps for set ${row.setNumber}`
                        }
                        onPress={() =>
                          updateSetField(
                            ex.id,
                            rIdx,
                            isTimed ? 'durationSeconds' : 'reps',
                            isTimed ? -5 : -1,
                          )
                        }
                        style={{
                          width: isNarrow ? 26 : 28,
                          height: 28,
                          borderRadius: 8,
                          backgroundColor: palette.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Ionicons name="remove" size={14} color={palette.inkSoft} />
                      </Pressable>
                      <Text
                        numberOfLines={1}
                        style={{
                          minWidth: isNarrow ? 32 : 38,
                          textAlign: 'center',
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: isNarrow ? 13 : 16,
                          color: palette.ink,
                          flexShrink: 0,
                        }}
                      >
                        {isTimed ? `${row.durationSeconds}s` : row.reps}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          isTimed
                            ? `Increase duration for set ${row.setNumber}`
                            : `Increase reps for set ${row.setNumber}`
                        }
                        onPress={() =>
                          updateSetField(
                            ex.id,
                            rIdx,
                            isTimed ? 'durationSeconds' : 'reps',
                            isTimed ? 5 : 1,
                          )
                        }
                        style={{
                          width: isNarrow ? 26 : 28,
                          height: 28,
                          borderRadius: 8,
                          backgroundColor: palette.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Ionicons name="add" size={14} color={palette.inkSoft} />
                      </Pressable>
                    </View>

                    {/* Tactile Check */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        row.completed
                          ? `Mark set ${row.setNumber} incomplete`
                          : `Complete set ${row.setNumber}`
                      }
                      accessibilityState={{ checked: row.completed }}
                      onPress={() => toggleSet(ex.id, rIdx)}
                      style={[
                        {
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          backgroundColor: row.completed ? palette.green : palette.surface,
                          borderWidth: 1.5,
                          borderColor: row.completed ? palette.greenDeep : palette.borderStrong,
                          borderBottomWidth: row.completed ? 3 : 4,
                          borderBottomColor: row.completed ? palette.greenDeep : palette.lipNeutral,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={row.completed ? '#FFFFFF' : palette.inkMuted}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            </TactileCard>
          );
        })}
        {/* CANCEL ACTIVE WORKOUT CONFIRMATION (P09) */}
        <V2ModalDialog
          visible={confirmCancelOpen}
          transparent
          animationType="fade"
          title="End Workout"
          backdropStyle={styles.modalBackdrop}
          onClose={() => setConfirmCancelOpen(false)}
        >
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}
          >
            <KickerLabel color={palette.coral}>DISCARD SESSION</KickerLabel>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 22,
                color: palette.ink,
              }}
            >
              End workout without saving?
            </Text>
            <Text style={{ fontFamily: SANS_FONT, fontSize: 14, color: palette.inkSoft }}>
              Your in-progress sets and elapsed time for {activeRoutine.name} will be discarded.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Keep Training"
                tone="surface"
                size="sm"
                onPress={() => setConfirmCancelOpen(false)}
              />
              <TactileButton
                label="Discard Session"
                tone="coral"
                size="sm"
                onPress={() => {
                  setConfirmCancelOpen(false);
                  cancelWorkoutSession();
                }}
              />
            </View>
          </TactileCard>
        </V2ModalDialog>
      </View>
    );
  }

  // =========================================================================
  // WORKOUT ARENA HOME (openGym Kinetic Studio)
  // =========================================================================
  return (
    <View style={{ gap: 22 }}>
      {/* COMPACT PAGE HEADER (eliminates duplicate 3D Form buttons!) */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <View style={{ flexShrink: 1, maxWidth: '100%' }}>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 30,
              letterSpacing: -0.8,
              color: palette.ink,
            }}
          >
            Workout Arena
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              marginTop: 2,
            }}
          >
            Strength routines, interactive 3D form demos, and effortless set logging.
          </Text>
        </View>
        <TactileButton
          label="New Routine"
          icon="add"
          tone="coral"
          size="md"
          onPress={() => setCreateOpen(true)}
        />
      </View>

      {/* VIEW SWITCHER PILLS: ROUTINES DECK | 3D FORM STUDIO */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        {(
          [
            {
              id: 'routines',
              label: `Routine Deck (${data.routines.length})`,
              icon: 'barbell-outline',
            },
            {
              id: 'library',
              label: `3D Exercise Library (${EXERCISE_LIBRARY.length})`,
              icon: 'cube-outline',
            },
          ] as const
        ).map((tab) => {
          const active = arenaTab === tab.id;
          const activeInk = pickOnFillInk(palette.coral);
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                playSound('tick');
                setArenaTab(tab.id);
              }}
              style={[
                {
                  maxWidth: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: active ? palette.coral : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor: active ? palette.coralDeep : palette.borderStrong,
                  borderBottomWidth: active ? 4 : 3,
                  borderBottomColor: active ? palette.coralDeep : palette.lipNeutral,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name={tab.icon} size={16} color={active ? activeInk : palette.inkSoft} />
              <Text
                style={{
                  flexShrink: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 13,
                  color: active ? activeInk : palette.ink,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {arenaTab === 'library' ? (
        <View style={{ gap: 18 }}>
          {/* INTERACTIVE 4-ANGLE 3D FORM DEMONSTRATION STAGE */}
          <ExerciseDemoStage
            exercise={selectedDemo}
            paused={demoStagePaused}
            positionLabel={
              selectedFilteredIdx >= 0
                ? `${selectedFilteredIdx + 1} / ${filteredLibrary.length}`
                : undefined
            }
            onPrevExercise={() => stepSelectedExercise(-1)}
            onNextExercise={() => stepSelectedExercise(1)}
            onSelectExercise={(next) => setSelectedDemo(next)}
            onAddToRoutine={addDemoExerciseToBuilder}
          />

          {/* SEARCH & MULTI-FACET FILTER BAR */}
          <TactileCard variant="raised" style={{ padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  backgroundColor: palette.surfaceSubtle,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                }}
              >
                <Ionicons name="search" size={18} color={palette.inkMuted} />
                <TextInput
                  value={libraryQuery}
                  onChangeText={(val) => {
                    setLibraryQuery(val);
                    setVisibleCount(24);
                  }}
                  placeholder={`Search ${EXERCISE_LIBRARY.length} exercises (e.g. chest press, hack squat, rings, yoga)...`}
                  placeholderTextColor={palette.inkMuted}
                  style={{
                    flex: 1,
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 14,
                    color: palette.ink,
                  }}
                />
                {libraryQuery.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      setLibraryQuery('');
                      setVisibleCount(24);
                    }}
                    style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
                  >
                    <Ionicons name="close-circle" size={18} color={palette.inkMuted} />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toggle equipment, level, and style filters"
                onPress={() => {
                  playSound('tick');
                  setFiltersExpanded((v) => !v);
                }}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 13,
                    paddingVertical: 11,
                    borderRadius: 14,
                    backgroundColor:
                      filtersExpanded || activeExtraFilterCount > 0
                        ? palette.coralSoft
                        : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor:
                      filtersExpanded || activeExtraFilterCount > 0 ? palette.coral : 'transparent',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons
                  name="options-outline"
                  size={16}
                  color={
                    filtersExpanded || activeExtraFilterCount > 0 ? palette.coral : palette.inkSoft
                  }
                />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color:
                      filtersExpanded || activeExtraFilterCount > 0
                        ? palette.coralDeep
                        : palette.inkSoft,
                  }}
                >
                  Filters{activeExtraFilterCount > 0 ? ` (${activeExtraFilterCount})` : ''}
                </Text>
              </Pressable>
            </View>

            {/* Body Part Pills with live counts */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {BODY_PART_FILTERS.map((bp) => {
                const active = libraryBodyPart === bp.id;
                const count = bodyPartCounts[bp.id] ?? 0;
                return (
                  <Pressable
                    key={bp.id}
                    onPress={() => {
                      playSound('tick');
                      setLibraryBodyPart(bp.id);
                      setVisibleCount(24);
                    }}
                    style={[
                      {
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 99,
                        backgroundColor: active ? palette.coral : palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? palette.coralDeep : 'transparent',
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: active ? '#FFFFFF' : palette.inkSoft,
                      }}
                    >
                      {bp.label} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Equipment Group Quick Filter Strip */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {EQUIPMENT_FILTER_GROUPS.map((eqGroup) => {
                const active = libraryEquipmentGroup === eqGroup.id;
                return (
                  <Pressable
                    key={eqGroup.id}
                    onPress={() => {
                      playSound('tick');
                      setLibraryEquipmentGroup(eqGroup.id);
                      setVisibleCount(24);
                    }}
                    style={[
                      {
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 99,
                        backgroundColor: active ? palette.ink : palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: active ? palette.ink : palette.borderStrong,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 10,
                        color: active ? palette.surface : palette.inkSoft,
                      }}
                    >
                      {eqGroup.label.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Collapsible Difficulty & Training Style Facets */}
            {filtersExpanded ? (
              <View
                style={{
                  gap: 10,
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: palette.surfaceSubtle,
                }}
              >
                <View style={{ gap: 6 }}>
                  <KickerLabel color={palette.inkMuted}>DIFFICULTY LEVEL</KickerLabel>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {DIFFICULTY_FILTERS.map((df) => {
                      const active = libraryDifficulty === df;
                      return (
                        <Pressable
                          key={df}
                          onPress={() => {
                            playSound('tick');
                            setLibraryDifficulty(df);
                            setVisibleCount(24);
                          }}
                          style={[
                            {
                              paddingHorizontal: 11,
                              paddingVertical: 5,
                              borderRadius: 99,
                              backgroundColor: active ? palette.coral : palette.surface,
                              borderWidth: 1,
                              borderColor: active ? palette.coralDeep : palette.borderStrong,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: SANS_FONT,
                              fontWeight: '800',
                              fontSize: 11,
                              color: active ? '#FFFFFF' : palette.inkSoft,
                            }}
                          >
                            {df === 'All' ? 'All Levels' : df}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={{ gap: 6 }}>
                  <KickerLabel color={palette.inkMuted}>TRAINING STYLE</KickerLabel>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {STYLE_FILTERS.map((st) => {
                      const active = libraryStyle === st;
                      return (
                        <Pressable
                          key={st}
                          onPress={() => {
                            playSound('tick');
                            setLibraryStyle(st);
                            setVisibleCount(24);
                          }}
                          style={[
                            {
                              paddingHorizontal: 11,
                              paddingVertical: 5,
                              borderRadius: 99,
                              backgroundColor: active ? palette.coral : palette.surface,
                              borderWidth: 1,
                              borderColor: active ? palette.coralDeep : palette.borderStrong,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: SANS_FONT,
                              fontWeight: '800',
                              fontSize: 11,
                              color: active ? '#FFFFFF' : palette.inkSoft,
                            }}
                          >
                            {st === 'All' ? 'All Styles' : st}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            ) : null}

            {/* EXERCISE CATALOGUE GRID (Paginated for crisp mobile/PWA performance) */}
            <View style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <KickerLabel color={palette.inkMuted}>
                  SELECT AN EXERCISE TO INSPECT ITS 3D FORM ({filteredLibrary.length} OF{' '}
                  {EXERCISE_LIBRARY.length})
                </KickerLabel>
                {hasAnyFilter ? (
                  <Pressable
                    onPress={() => {
                      playSound('tap');
                      clearLibraryFilters();
                    }}
                    style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: palette.coral,
                      }}
                    >
                      Clear filters
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {filteredLibrary.length === 0 ? (
                <View style={{ paddingVertical: 20, alignItems: 'center', gap: 10 }}>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 14,
                      color: palette.inkMuted,
                      textAlign: 'center',
                    }}
                  >
                    No exercises match your current search and filters.
                  </Text>
                  <TactileButton
                    label="Reset All Filters"
                    tone="surface"
                    size="sm"
                    onPress={clearLibraryFilters}
                  />
                </View>
              ) : (
                <>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {filteredLibrary.slice(0, visibleCount).map((item) => {
                      const isSelected = selectedDemo.id === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            playSound('pop');
                            setSelectedDemo(item);
                          }}
                          style={[
                            {
                              width: isWide ? '32%' : '100%',
                              flexGrow: 1,
                              minWidth: 210,
                              padding: 13,
                              borderRadius: 15,
                              backgroundColor: isSelected
                                ? palette.coralSoft
                                : palette.surfaceSubtle,
                              borderWidth: 1.5,
                              borderColor: isSelected ? palette.coral : 'transparent',
                              gap: 6,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <Text
                              numberOfLines={1}
                              style={{
                                flex: 1,
                                fontFamily: DISPLAY_FONT,
                                fontWeight: '800',
                                fontSize: 15,
                                color: isSelected ? palette.coralDeep : palette.ink,
                              }}
                            >
                              {item.name}
                            </Text>
                            {isSelected ? (
                              <View
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 99,
                                  backgroundColor: palette.coral,
                                }}
                              />
                            ) : (
                              <Text
                                style={{
                                  fontFamily: MONO_FONT,
                                  fontWeight: '700',
                                  fontSize: 9,
                                  color: palette.inkMuted,
                                }}
                              >
                                {item.difficulty.slice(0, 3).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <Text
                              numberOfLines={1}
                              style={{
                                flex: 1,
                                fontFamily: SANS_FONT,
                                fontWeight: '700',
                                fontSize: 11,
                                color: palette.inkSoft,
                              }}
                            >
                              {item.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(' · ')}
                            </Text>
                            <Text
                              style={{
                                fontFamily: MONO_FONT,
                                fontWeight: '700',
                                fontSize: 10,
                                color: palette.inkMuted,
                                textTransform: 'uppercase',
                              }}
                            >
                              {item.equipment}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>

                  {filteredLibrary.length > visibleCount ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 10,
                        paddingTop: 6,
                      }}
                    >
                      <TactileButton
                        label={`Show 24 more (${filteredLibrary.length - visibleCount} remaining)`}
                        icon="chevron-down"
                        tone="surface"
                        size="sm"
                        onPress={() => setVisibleCount((c) => c + 24)}
                      />
                      <Pressable
                        onPress={() => {
                          playSound('tick');
                          setVisibleCount(filteredLibrary.length);
                        }}
                        style={
                          Platform.OS === 'web' ? { cursor: 'pointer', padding: 6 } : { padding: 6 }
                        }
                      >
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color: palette.coral,
                          }}
                        >
                          Show all
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              )}
            </View>
          </TactileCard>
        </View>
      ) : (
        <>
          {/* DARK ALPINE SUMMIT HERO STAGE */}
          <TactileCard
            variant="darkStage"
            style={{
              overflow: 'hidden',
              flexDirection: isWide ? 'row' : 'column',
              alignItems: 'stretch',
            }}
          >
            <View
              style={{
                width: isWide ? 310 : '100%',
                minHeight: isWide ? 236 : 200,
                overflow: 'hidden',
                backgroundColor: '#191B2C',
              }}
            >
              <Image
                source={STUDIO_ART.workoutSummit}
                // In flow, native sizes the parent to the full image height.
                style={{ position: 'absolute', width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>

            <View
              style={{ flex: 1, width: '100%', padding: 24, justifyContent: 'center', gap: 14 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 5,
                    borderRadius: 99,
                    backgroundColor: 'rgba(202, 246, 58, 0.16)',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 11,
                      color: '#CAF63A',
                    }}
                  >
                    WEEKLY RHYTHM
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '700',
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.6)',
                  }}
                >
                  {data.workoutLogs.length} in last 28d
                </Text>
              </View>

              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 30,
                  color: '#FFFFFF',
                  letterSpacing: -0.7,
                }}
              >
                {data.workoutsThisWeek} {data.workoutsThisWeek === 1 ? 'session' : 'sessions'} this
                week
              </Text>

              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 15,
                  color: 'rgba(255,255,255,0.72)',
                }}
              >
                Pick a routine below to launch the live set logger & automatic rest timer.
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
                {data.routines[0] ? (
                  <TactileButton
                    label={`Start ${data.routines[0].name}`}
                    icon="flash"
                    tone="volt"
                    size="md"
                    onPress={() => startSession(data.routines[0])}
                  />
                ) : (
                  <TactileButton
                    label={installingStarters ? 'Installing...' : 'Install Starter Routines'}
                    icon="sparkles"
                    tone="volt"
                    size="md"
                    disabled={installingStarters}
                    onPress={async () => {
                      if (installingStarters) return;
                      setInstallingStarters(true);
                      try {
                        await data.createRoutinesBatch(STARTER_ROUTINES);
                        playSound('fanfare');
                        triggerBurst({
                          title: '3 studio routines ready!',
                          color: '#CAF63A',
                          celebratePip: true,
                        });
                      } catch (err) {
                        showError(
                          'Could not install starters',
                          getSaveFailureMessage(err, 'Failed to add starter routines.'),
                        );
                      } finally {
                        setInstallingStarters(false);
                      }
                    }}
                  />
                )}
              </View>
            </View>
          </TactileCard>

          {/* YOUR ROUTINES GRID */}
          <View style={{ gap: 12 }}>
            <KickerLabel color={palette.inkSoft}>
              YOUR ROUTINE DECK ({data.routines.length})
            </KickerLabel>

            {data.routines.length === 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                {STARTER_ROUTINES.map((sr) => (
                  <TactileCard
                    key={sr.name}
                    variant="raised"
                    containerStyle={{ width: isWide ? '31.5%' : '100%', flexGrow: 1 }}
                    style={{ padding: 20, gap: 12 }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <View
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 99,
                          backgroundColor: palette.coralSoft,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 11,
                            color: palette.coral,
                          }}
                        >
                          {sr.goalTag}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 11,
                          color: palette.inkMuted,
                        }}
                      >
                        {sr.exercises.length} moves
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 20,
                        color: palette.ink,
                      }}
                    >
                      {sr.name}
                    </Text>
                    <Text style={{ fontFamily: SANS_FONT, fontSize: 13, color: palette.inkSoft }}>
                      {sr.description}
                    </Text>
                    <TactileButton
                      label="Add to My Deck"
                      icon="add"
                      tone="coral"
                      size="sm"
                      disabled={installingStarters}
                      onPress={async () => {
                        if (installingStarters) return;
                        setInstallingStarters(true);
                        try {
                          await data.createRoutineWithExercises(sr);
                          playSound('pop');
                          triggerBurst({
                            title: `${sr.name} added!`,
                            xp: 10,
                            color: palette.coral,
                          });
                        } catch (err) {
                          showError(
                            'Routine not saved',
                            getSaveFailureMessage(err, 'Could not add this routine.'),
                          );
                        } finally {
                          setInstallingStarters(false);
                        }
                      }}
                    />
                  </TactileCard>
                ))}
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
                {data.routines.map((routine) => (
                  <TactileCard
                    key={routine.id}
                    variant="raised"
                    containerStyle={{ width: isWide ? '48.6%' : '100%', flexGrow: 1 }}
                    style={{ padding: 22, gap: 14, justifyContent: 'space-between' }}
                  >
                    <View style={{ gap: 14 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 10,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 99,
                                backgroundColor: palette.coralSoft,
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: SANS_FONT,
                                  fontWeight: '800',
                                  fontSize: 11,
                                  color: palette.coral,
                                }}
                              >
                                {routine.goal_tag || 'Strength'}
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontFamily: MONO_FONT,
                                fontWeight: '700',
                                fontSize: 11,
                                color: palette.inkMuted,
                              }}
                            >
                              {routine.exercises.length} exercises
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontFamily: DISPLAY_FONT,
                              fontWeight: '800',
                              fontSize: 22,
                              color: palette.ink,
                              marginTop: 8,
                            }}
                          >
                            {routine.name}
                          </Text>
                          {routine.description ? (
                            <Text
                              style={{
                                fontFamily: SANS_FONT,
                                fontSize: 13,
                                color: palette.inkSoft,
                                marginTop: 3,
                              }}
                            >
                              {routine.description}
                            </Text>
                          ) : null}
                        </View>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${routine.name}`}
                          onPress={() => {
                            playSound('tap');
                            setConfirmDeleteRoutineId(routine.id);
                          }}
                          style={[
                            {
                              minWidth: 44,
                              minHeight: 44,
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: 12,
                              flexShrink: 0,
                            },
                            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Ionicons name="trash-outline" size={17} color={palette.inkMuted} />
                        </Pressable>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {routine.exercises.slice(0, 6).map((ex) => {
                          const hasDemo = findExerciseDemoByName(ex.name) !== null;
                          return hasDemo ? (
                            <Pressable
                              key={ex.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Inspect 3D form for ${ex.name}`}
                              onPress={() => openExerciseInFormStudio(ex.name)}
                              style={[
                                {
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 5,
                                  paddingHorizontal: 10,
                                  paddingVertical: 5,
                                  borderRadius: 10,
                                  backgroundColor: palette.surfaceSubtle,
                                },
                                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                              ]}
                            >
                              <Ionicons name="cube-outline" size={11} color={palette.coral} />
                              <Text
                                style={{
                                  fontFamily: SANS_FONT,
                                  fontWeight: '700',
                                  fontSize: 12,
                                  color: palette.inkSoft,
                                }}
                              >
                                {ex.name}
                              </Text>
                            </Pressable>
                          ) : (
                            <View
                              key={ex.id}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 10,
                                backgroundColor: palette.surfaceSubtle,
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: SANS_FONT,
                                  fontWeight: '700',
                                  fontSize: 12,
                                  color: palette.inkSoft,
                                }}
                              >
                                {ex.name}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>

                    <TactileButton
                      label="Launch Live Session"
                      icon="play"
                      tone="coral"
                      size="md"
                      fullWidth
                      onPress={() => startSession(routine)}
                    />
                  </TactileCard>
                ))}
              </View>
            )}
          </View>
        </>
      )}

      {/* CREATE ROUTINE MODAL */}
      <V2ModalDialog
        visible={createOpen}
        transparent
        animationType="fade"
        title="Create Routine"
        backdropStyle={styles.modalBackdrop}
        onClose={() => setCreateOpen(false)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <View>
              <KickerLabel color={palette.coral}>PROGRAM BUILDER</KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 24,
                  color: palette.ink,
                }}
              >
                Create Routine
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Create Routine"
              onPress={() => setCreateOpen(false)}
              style={{ padding: 6 }}
            >
              <Ionicons name="close" size={24} color={palette.inkSoft} />
            </Pressable>
          </View>

          <View style={{ gap: 6 }}>
            <KickerLabel>ROUTINE NAME</KickerLabel>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g. Push Day Sculpt"
              placeholderTextColor={palette.inkMuted}
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 15,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 14,
                padding: 13,
              }}
            />
          </View>

          <View style={{ gap: 6 }}>
            <KickerLabel>DESCRIPTION</KickerLabel>
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Chest, shoulders, triceps power"
              placeholderTextColor={palette.inkMuted}
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 14,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 14,
                padding: 13,
              }}
            />
          </View>

          <View style={{ gap: 6 }}>
            <KickerLabel>EXERCISES (COMMA SEPARATED)</KickerLabel>
            <TextInput
              value={newExercises}
              onChangeText={setNewExercises}
              multiline
              placeholder="Barbell Squat, Dumbbell Bench, Pull-Ups"
              placeholderTextColor={palette.inkMuted}
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 14,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 14,
                padding: 13,
                minHeight: 74,
              }}
            />

            {/* Quick-add search from the whole library */}
            <View style={{ gap: 6, marginTop: 4 }}>
              <TextInput
                value={builderSearch}
                onChangeText={setBuilderSearch}
                placeholder={`Quick-add from ${EXERCISE_LIBRARY.length} exercises...`}
                placeholderTextColor={palette.inkMuted}
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12,
                  color: palette.ink,
                  backgroundColor: palette.surfaceSubtle,
                  borderRadius: 10,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                }}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                {builderSuggestions.map((ex) => (
                  <Pressable
                    key={ex.id}
                    onPress={() => {
                      playSound('tick');
                      addDemoExerciseToBuilder(ex);
                    }}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 3,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 99,
                        backgroundColor: palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: palette.borderStrong,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons name="add" size={11} color={palette.coral} />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 11,
                        color: palette.ink,
                      }}
                    >
                      {ex.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {createError ? (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 12,
                color: palette.coral,
              }}
            >
              {createError}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              disabled={creatingRoutine}
              onPress={() => setCreateOpen(false)}
            />
            <TactileButton
              label={creatingRoutine ? 'Saving...' : 'Save Routine'}
              icon="barbell"
              tone="coral"
              size="md"
              disabled={!newName.trim() || creatingRoutine}
              onPress={() => void handleCreateRoutine()}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>

      {/* CONFIRM DELETE ROUTINE MODAL (P09) */}
      <V2ModalDialog
        visible={confirmDeleteRoutineId !== null}
        transparent
        animationType="fade"
        title="Remove Routine"
        backdropStyle={styles.modalBackdrop}
        onClose={() => setConfirmDeleteRoutineId(null)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}>
          <KickerLabel color={palette.coral}>REMOVE ROUTINE</KickerLabel>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 22,
              color: palette.ink,
            }}
          >
            Remove this routine?
          </Text>
          <Text style={{ fontFamily: SANS_FONT, fontSize: 14, color: palette.inkSoft }}>
            Past logged workouts stay in your history, but this routine will be removed from your
            deck.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="sm"
              onPress={() => setConfirmDeleteRoutineId(null)}
            />
            <TactileButton
              label="Remove Routine"
              icon="trash"
              tone="coral"
              size="sm"
              onPress={async () => {
                const id = confirmDeleteRoutineId;
                if (!id) return;
                try {
                  await data.removeRoutineById(id);
                  setConfirmDeleteRoutineId(null);
                } catch (err) {
                  showError(
                    'Could not remove routine',
                    getSaveFailureMessage(err, 'Failed to remove routine.'),
                  );
                }
              }}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
