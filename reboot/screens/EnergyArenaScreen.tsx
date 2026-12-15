import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import {
  useRebootData,
  type LoggedArenaSet,
  type RoutineWithExercises,
} from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { STUDIO_ART } from '@/reboot/assets';
import {
  GlossyProgressBar,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import {
  BODY_PART_FILTERS,
  EXERCISE_LIBRARY,
  MUSCLE_LABELS,
  filterExerciseLibrary,
  resolveExerciseDemoByName,
  type BodyPartCategory,
  type ExerciseDemoEntry,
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

type LiveSet = {
  setNumber: number;
  weight: number;
  reps: number;
  completed: boolean;
};

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EnergyArenaScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const [activeRoutine, setActiveRoutine] = useState<RoutineWithExercises | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [liveSets, setLiveSets] = useState<Record<string, LiveSet[]>>({});
  const [expandedDemoExId, setExpandedDemoExId] = useState<string | null>(null);

  // Arena home tab: Routines Deck vs 3D Form Library
  const [arenaTab, setArenaTab] = useState<'routines' | 'library'>('routines');
  const [selectedDemo, setSelectedDemo] = useState<ExerciseDemoEntry>(EXERCISE_LIBRARY[0]);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryBodyPart, setLibraryBodyPart] = useState<'all' | BodyPartCategory>('all');

  const filteredLibrary = useMemo(
    () => filterExerciseLibrary({ query: libraryQuery, bodyPart: libraryBodyPart }),
    [libraryQuery, libraryBodyPart],
  );

  // Custom routine modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const newTag = 'Strength';
  const [newExercises, setNewExercises] = useState(
    'Barbell Bench Press, Barbell Back Squat, Pull-Up',
  );

  const openExerciseInFormStudio = (exerciseName: string) => {
    playSound('pop');
    setSelectedDemo(resolveExerciseDemoByName(exerciseName));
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
    setCreateOpen(true);
  };

  useEffect(() => {
    if (!activeRoutine) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [activeRoutine]);

  useEffect(() => {
    if (restSec <= 0) return;
    const id = setInterval(() => {
      setRestSec((s) => {
        if (s <= 1) {
          playSound('chime');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restSec, playSound]);

  const startSession = (routine: RoutineWithExercises) => {
    playSound('chime');
    const init: Record<string, LiveSet[]> = {};
    routine.exercises.forEach((ex) => {
      init[ex.id] = [
        { setNumber: 1, weight: 20, reps: 10, completed: false },
        { setNumber: 2, weight: 20, reps: 10, completed: false },
        { setNumber: 3, weight: 20, reps: 10, completed: false },
      ];
    });
    setLiveSets(init);
    setElapsedSec(0);
    setRestSec(0);
    setExpandedDemoExId(routine.exercises[0]?.id ?? null);
    setActiveRoutine(routine);
  };

  const toggleSet = (exId: string, idx: number) => {
    setLiveSets((prev) => {
      const rows = [...(prev[exId] ?? [])];
      const cur = rows[idx];
      if (!cur) return prev;
      const nextDone = !cur.completed;
      rows[idx] = { ...cur, completed: nextDone };
      if (nextDone) {
        playSound('combo');
        setRestSec(60);
      } else {
        playSound('tap');
      }
      return { ...prev, [exId]: rows };
    });
  };

  const updateSetField = (exId: string, idx: number, field: 'weight' | 'reps', delta: number) => {
    playSound('tick');
    setLiveSets((prev) => {
      const rows = [...(prev[exId] ?? [])];
      const cur = rows[idx];
      if (!cur) return prev;
      rows[idx] = { ...cur, [field]: Math.max(0, cur[field] + delta) };
      return { ...prev, [exId]: rows };
    });
  };

  const addSetRow = (exId: string) => {
    playSound('tap');
    setLiveSets((prev) => {
      const rows = prev[exId] ?? [];
      const last = rows[rows.length - 1] ?? { weight: 20, reps: 10 };
      return {
        ...prev,
        [exId]: [
          ...rows,
          { setNumber: rows.length + 1, weight: last.weight, reps: last.reps, completed: false },
        ],
      };
    });
  };

  const sessionStats = useMemo(() => {
    let done = 0;
    let total = 0;
    let volume = 0;
    Object.values(liveSets).forEach((rows) => {
      rows.forEach((r) => {
        total++;
        if (r.completed) {
          done++;
          volume += r.weight * r.reps;
        }
      });
    });
    return { done, total, volume };
  }, [liveSets]);

  const finishWorkout = async () => {
    if (!activeRoutine) return;
    const completedByEx: Record<string, number> = {};
    const setsByEx: Record<string, LoggedArenaSet[]> = {};
    for (const [exId, rows] of Object.entries(liveSets)) {
      completedByEx[exId] = rows.filter((r) => r.completed).length;
      setsByEx[exId] = rows.map((r) => ({
        setNumber: r.setNumber,
        weight: r.weight,
        reps: r.reps,
        completed: r.completed,
      }));
    }
    const routineName = activeRoutine.name;
    const vol = sessionStats.volume;
    const dur = Math.max(60, elapsedSec);

    await data.completeWorkout({
      routine: activeRoutine,
      durationSeconds: dur,
      completedSetsByExercise: completedByEx,
      setsByExercise: setsByEx,
    });
    setActiveRoutine(null);
    triggerMilestone({
      title: `${routineName} Crushed!`,
      subtitle: `${sessionStats.done} sets completed • ${vol.toLocaleString()} kg moved in ${formatClock(dur)}.`,
      xp: 90,
      badgeKind: 'mover',
      accentColor: '#CAF63A',
      ctaLabel: 'Lock In Gains',
    });
  };

  const handleCreateRoutine = async () => {
    if (!newName.trim()) return;
    const exList = newExercises
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await data.createRoutineWithExercises({
      name: newName.trim(),
      description: newDesc.trim() || 'Custom studio strength program',
      goalTag: newTag,
      exercises: exList.length > 0 ? exList : ['Push-Ups', 'Squats', 'Plank'],
    });
    playSound('celebrate');
    triggerBurst({
      title: 'Routine built!',
      subtitle: newName.trim(),
      xp: 20,
      color: palette.coral,
    });
    setNewName('');
    setNewDesc('');
    setCreateOpen(false);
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
                onPress={() => {
                  playSound('tap');
                  setActiveRoutine(null);
                }}
              />
              <TactileButton
                label="Finish Workout"
                icon="checkmark-done"
                tone="volt"
                size="md"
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
                {sessionStats.volume.toLocaleString()} <Text style={{ fontSize: 13 }}>kg</Text>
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
                  onPress={() => {
                    playSound('tick');
                    setRestSec((s) => s + 15);
                  }}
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
                  onPress={() => setRestSec(0)}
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
          const resolvedDemo = resolveExerciseDemoByName(ex.name);
          return (
            <TactileCard key={ex.id} variant="raised" style={{ padding: 20, gap: 14 }}>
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
                  <TactileButton
                    label="+ Set"
                    tone="surface"
                    size="sm"
                    onPress={() => addSetRow(ex.id)}
                  />
                </View>
              </View>

              {demoOpen ? (
                <ExerciseDemoStage
                  exercise={resolvedDemo}
                  compact
                  onClose={() => setExpandedDemoExId(null)}
                />
              ) : null}

              {/* Column Labels */}
              <View style={{ flexDirection: 'row', paddingHorizontal: 8 }}>
                <Text
                  style={{
                    width: 44,
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: palette.inkMuted,
                  }}
                >
                  SET
                </Text>
                <Text
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: palette.inkMuted,
                  }}
                >
                  WEIGHT (KG)
                </Text>
                <Text
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: palette.inkMuted,
                  }}
                >
                  REPS
                </Text>
                <Text
                  style={{
                    width: 52,
                    textAlign: 'center',
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 11,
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
                      gap: 8,
                      padding: 8,
                      borderRadius: 15,
                      backgroundColor: row.completed ? palette.greenSoft : palette.surfaceSubtle,
                      borderWidth: 1.5,
                      borderColor: row.completed ? `${palette.green}55` : 'transparent',
                    }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 11,
                        backgroundColor: palette.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 14,
                          color: palette.ink,
                        }}
                      >
                        {row.setNumber}
                      </Text>
                    </View>

                    {/* Weight Stepper */}
                    <View
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Pressable
                        onPress={() => updateSetField(ex.id, rIdx, 'weight', -2.5)}
                        style={{ padding: 6, borderRadius: 8, backgroundColor: palette.surface }}
                      >
                        <Ionicons name="remove" size={14} color={palette.inkSoft} />
                      </Pressable>
                      <Text
                        style={{
                          minWidth: 44,
                          textAlign: 'center',
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 16,
                          color: palette.ink,
                        }}
                      >
                        {row.weight}
                      </Text>
                      <Pressable
                        onPress={() => updateSetField(ex.id, rIdx, 'weight', 2.5)}
                        style={{ padding: 6, borderRadius: 8, backgroundColor: palette.surface }}
                      >
                        <Ionicons name="add" size={14} color={palette.inkSoft} />
                      </Pressable>
                    </View>

                    {/* Reps Stepper */}
                    <View
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Pressable
                        onPress={() => updateSetField(ex.id, rIdx, 'reps', -1)}
                        style={{ padding: 6, borderRadius: 8, backgroundColor: palette.surface }}
                      >
                        <Ionicons name="remove" size={14} color={palette.inkSoft} />
                      </Pressable>
                      <Text
                        style={{
                          minWidth: 32,
                          textAlign: 'center',
                          fontFamily: MONO_FONT,
                          fontWeight: '800',
                          fontSize: 16,
                          color: palette.ink,
                        }}
                      >
                        {row.reps}
                      </Text>
                      <Pressable
                        onPress={() => updateSetField(ex.id, rIdx, 'reps', 1)}
                        style={{ padding: 6, borderRadius: 8, backgroundColor: palette.surface }}
                      >
                        <Ionicons name="add" size={14} color={palette.inkSoft} />
                      </Pressable>
                    </View>

                    {/* Tactile Check */}
                    <Pressable
                      onPress={() => toggleSet(ex.id, rIdx)}
                      style={[
                        {
                          width: 44,
                          height: 40,
                          borderRadius: 12,
                          backgroundColor: row.completed ? palette.green : palette.surface,
                          borderWidth: 1.5,
                          borderColor: row.completed ? palette.greenDeep : palette.borderStrong,
                          borderBottomWidth: row.completed ? 3 : 4,
                          borderBottomColor: row.completed ? palette.greenDeep : palette.lipNeutral,
                          alignItems: 'center',
                          justifyContent: 'center',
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
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                playSound('tick');
                setArenaTab(tab.id);
              }}
              style={[
                {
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
              <Ionicons name={tab.icon} size={16} color={active ? '#FFFFFF' : palette.inkSoft} />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 13,
                  color: active ? '#FFFFFF' : palette.ink,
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
          {/* INTERACTIVE 3-ANGLE 3D FORM DEMONSTRATION STAGE */}
          <ExerciseDemoStage exercise={selectedDemo} onAddToRoutine={addDemoExerciseToBuilder} />

          {/* SEARCH & BODY PART FILTER BAR */}
          <TactileCard variant="raised" style={{ padding: 18, gap: 14 }}>
            <View
              style={{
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
                onChangeText={setLibraryQuery}
                placeholder="Search movement (e.g. flat chest press, squat, pull-up, row)..."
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
                  onPress={() => setLibraryQuery('')}
                  style={Platform.OS === 'web' ? { cursor: 'pointer' } : null}
                >
                  <Ionicons name="close-circle" size={18} color={palette.inkMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {BODY_PART_FILTERS.map((bp) => {
                const active = libraryBodyPart === bp.id;
                return (
                  <Pressable
                    key={bp.id}
                    onPress={() => {
                      playSound('tick');
                      setLibraryBodyPart(bp.id);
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
                      {bp.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* EXERCISE CATALOGUE GRID */}
            <View style={{ gap: 8 }}>
              <KickerLabel color={palette.inkMuted}>
                SELECT AN EXERCISE TO INSPECT ITS 3D FORM ({filteredLibrary.length})
              </KickerLabel>

              {filteredLibrary.length === 0 ? (
                <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 14,
                      color: palette.inkMuted,
                    }}
                  >
                    No exercises match “{libraryQuery}”. Try “chest press”, “squat”, or “row”.
                  </Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {filteredLibrary.map((item) => {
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
                            backgroundColor: isSelected ? palette.coralSoft : palette.surfaceSubtle,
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
                          ) : null}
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
                            style={{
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
                style={{ width: '100%', height: '100%' }}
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
                  {data.workoutLogs.length} sessions logged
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
                    label="Install Starter Routines"
                    icon="sparkles"
                    tone="volt"
                    size="md"
                    onPress={async () => {
                      for (const sr of STARTER_ROUTINES) {
                        await data.createRoutineWithExercises(sr);
                      }
                      playSound('fanfare');
                      triggerBurst({
                        title: '3 studio routines ready!',
                        xp: 25,
                        color: '#CAF63A',
                        celebratePip: true,
                      });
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
                      onPress={async () => {
                        await data.createRoutineWithExercises(sr);
                        playSound('pop');
                        triggerBurst({ title: `${sr.name} added!`, xp: 10, color: palette.coral });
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
                          onPress={() => {
                            playSound('tap');
                            void data.removeRoutineById(routine.id);
                          }}
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="trash-outline" size={17} color={palette.inkMuted} />
                        </Pressable>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {routine.exercises.slice(0, 6).map((ex) => (
                          <Pressable
                            key={ex.id}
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
                        ))}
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
      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}
          >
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
              <Pressable onPress={() => setCreateOpen(false)} style={{ padding: 6 }}>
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
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="md"
                onPress={() => setCreateOpen(false)}
              />
              <TactileButton
                label="Save Routine"
                icon="barbell"
                tone="coral"
                size="md"
                disabled={!newName.trim()}
                onPress={() => void handleCreateRoutine()}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>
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
