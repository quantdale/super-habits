import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { WORLD_ART } from '@/reboot/assets';
import {
  ChipPill,
  ClayButton,
  ClayCard,
  SectionHeader,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { type RoutineWithExercises, useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

const STARTER_ROUTINES = [
  {
    name: 'Upper Body Ignite',
    description: 'Press, row & glowing shoulder power',
    goalTag: 'Strength',
    color: '#FF613C',
    exercises: ['Incline Dumbbell Press', 'Single-Arm Cable Row', 'Arnold Press', 'Chin-Ups'],
  },
  {
    name: 'Lower Power Surge',
    description: 'Explosive squats, lunges & glute drive',
    goalTag: 'Power',
    color: '#3282F6',
    exercises: ['Goblet Squats', 'Romanian Deadlifts', 'Walking Lunges', 'Standing Calf Raises'],
  },
  {
    name: 'Sunlit Mobility Flow',
    description: 'Playful 20-min kinetic stretch & core',
    goalTag: 'Mobility',
    color: '#00C288',
    exercises: ['World’s Greatest Stretch', 'Hollow Body Holds', 'Kettlebell Swings', 'Cat-Cow Flow'],
  },
];

const CARD_COLORS = ['#FF613C', '#00C288', '#3282F6', '#8B5CF6', '#FF4582'];

export function EnergyArenaScreen() {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [activeRoutine, setActiveRoutine] = useState<RoutineWithExercises | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [checkedSets, setCheckedSets] = useState<Record<string, boolean>>({});
  const [creatorOpen, setCreatorOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newExercises, setNewExercises] = useState('Push-Ups, Squats, Plank');

  useEffect(() => {
    if (!activeRoutine) return;
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
      setRestSec((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [activeRoutine]);

  const startSession = (routine: RoutineWithExercises) => {
    setActiveRoutine(routine);
    setElapsedSec(0);
    setRestSec(0);
    setCheckedSets({});
    playSound('complete');
  };

  const toggleSet = (exId: string, setNum: number) => {
    const key = `${exId}::${setNum}`;
    const next = !checkedSets[key];
    setCheckedSets((cur) => ({ ...cur, [key]: next }));
    if (next) {
      playSound('pop');
      setRestSec(60);
    } else {
      playSound('tap');
    }
  };

  const finishSession = async () => {
    if (!activeRoutine) return;
    const completedSetsByExercise: Record<string, number> = {};
    for (const ex of activeRoutine.exercises) {
      let count = 0;
      for (let s = 1; s <= 3; s++) {
        if (checkedSets[`${ex.id}::${s}`]) count++;
      }
      completedSetsByExercise[ex.id] = Math.max(1, count);
    }
    const routineName = activeRoutine.name;
    await data.completeWorkout({
      routine: activeRoutine,
      durationSeconds: Math.max(60, elapsedSec),
      completedSetsByExercise,
    });
    setActiveRoutine(null);
    triggerBurst({
      title: `${routineName} Crushed! ⚡`,
      subtitle: 'Session logged to your Energy Arena',
      xp: 60,
      color: palette.coral,
      celebratePip: true,
    });
  };

  const handleCreateRoutine = async () => {
    if (!newName.trim()) return;
    const list = newExercises
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await data.createRoutineWithExercises({
      name: newName.trim(),
      description: newDesc.trim() || 'Custom Arena Routine',
      exercises: list.length > 0 ? list : [newName.trim()],
    });
    setNewName('');
    setNewDesc('');
    setCreatorOpen(false);
    triggerBurst({
      title: 'Routine Added!',
      subtitle: newName.trim(),
      xp: 15,
      color: palette.coral,
    });
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: isWide ? 28 : 16,
        paddingTop: 12,
        paddingBottom: 132,
        maxWidth: 1240,
        width: '100%',
        alignSelf: 'center',
        gap: 20,
      }}
    >
      <WorldHeroBanner
        image={WORLD_ART.worldWorkout}
        eyebrow="⚡ ENERGY ARENA"
        title="Move your body with kinetic joy."
        subtitle={`${data.workoutsThisWeek} sessions completed this week · ${data.routines.length} routines ready to launch`}
        accentColor={palette.coral}
        footerAction={
          !activeRoutine ? (
            <ClayButton
              label="Build Custom Routine"
              icon="fitness-center"
              color={palette.coral}
              shadowColor={palette.coralDark}
              onPress={() => setCreatorOpen(true)}
            />
          ) : undefined
        }
      />

      {/* ACTIVE LIVE WORKOUT ARENA */}
      {activeRoutine ? (
        <ClayCard accentColor={palette.coral} style={{ padding: 24, gap: 18 }}>
          <View
            style={{
              flexDirection: isWide ? 'row' : 'column',
              alignItems: isWide ? 'center' : 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View>
              <Text style={{ fontSize: 12, fontWeight: '900', color: palette.coral, textTransform: 'uppercase' }}>
                🔥 LIVE SESSION IN PROGRESS
              </Text>
              <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 28, fontWeight: '700', color: palette.ink }}>
                {activeRoutine.name}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  backgroundColor: palette.coralSoft,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                }}
              >
                <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: '700', color: palette.coral }}>
                  ⏱ {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
                </Text>
              </View>
              {restSec > 0 ? (
                <Pressable
                  onPress={() => setRestSec(0)}
                  style={{
                    backgroundColor: palette.sky,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: '#FFF' }}>
                    Rest {restSec}s ✕
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={{ gap: 12 }}>
            {(activeRoutine.exercises.length > 0
              ? activeRoutine.exercises
              : [{ id: 'solo', name: activeRoutine.name }]
            ).map((ex) => (
              <View
                key={ex.id}
                style={{
                  padding: 16,
                  borderRadius: 22,
                  backgroundColor: palette.surfaceAlt,
                  flexDirection: isWide ? 'row' : 'column',
                  alignItems: isWide ? 'center' : 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: '700', color: palette.ink }}>
                  {ex.name}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {[1, 2, 3].map((setNum) => {
                    const checked = Boolean(checkedSets[`${ex.id}::${setNum}`]);
                    return (
                      <Pressable
                        key={setNum}
                        onPress={() => toggleSet(ex.id, setNum)}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 16,
                          backgroundColor: checked ? palette.mint : palette.surface,
                          borderWidth: 2,
                          borderColor: checked ? palette.mint : palette.surfaceBorder,
                          borderBottomWidth: 4,
                          borderBottomColor: checked ? palette.mintDark : palette.surfaceBevel,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <MaterialIcons
                          name={checked ? 'check-circle' : 'radio-button-unchecked'}
                          size={18}
                          color={checked ? '#FFFFFF' : palette.inkMuted}
                        />
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '900',
                            color: checked ? '#FFFFFF' : palette.ink,
                          }}
                        >
                          Set {setNum}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 6 }}>
            <ClayButton
              label="Leave"
              color={palette.surfaceAlt}
              shadowColor={palette.surfaceBevel}
              textColor={palette.ink}
              onPress={() => setActiveRoutine(null)}
            />
            <ClayButton
              label="Finish & Claim +60 XP"
              icon="emoji-events"
              size="lg"
              color={palette.mint}
              shadowColor={palette.mintDark}
              onPress={() => void finishSession()}
            />
          </View>
        </ClayCard>
      ) : null}

      {/* ROUTINE DECK */}
      <View>
        <SectionHeader
          title="Your Training Deck"
          subtitle="Tap Launch to pop sets & run live rest timers"
        />

        {data.routines.length === 0 ? (
          <ClayCard style={{ padding: 24, gap: 16 }}>
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
              Pick a 1-Tap Starter Routine Pack 🏋️
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {STARTER_ROUTINES.map((pack) => (
                <ClayCard
                  key={pack.name}
                  accentColor={pack.color}
                  style={{ width: isWide ? '31.5%' : '100%', flexGrow: 1, padding: 18, gap: 10 }}
                >
                  <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 19, fontWeight: '700', color: palette.ink }}>
                    {pack.name}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
                    {pack.description}
                  </Text>
                  <ClayButton
                    label="Add Pack"
                    icon="add"
                    size="sm"
                    color={pack.color}
                    shadowColor="rgba(0,0,0,0.25)"
                    onPress={async () => {
                      await data.createRoutineWithExercises(pack);
                      triggerBurst({
                        title: `${pack.name} Ready!`,
                        subtitle: `${pack.exercises.length} exercises loaded`,
                        xp: 15,
                        color: pack.color,
                      });
                    }}
                  />
                </ClayCard>
              ))}
            </View>
          </ClayCard>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {data.routines.map((routine, idx) => {
              const hue = CARD_COLORS[idx % CARD_COLORS.length];
              return (
                <ClayCard
                  key={routine.id}
                  accentColor={hue}
                  style={{
                    width: isWide ? '48.6%' : '100%',
                    flexGrow: 1,
                    padding: 20,
                    gap: 14,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View
                        style={{
                          alignSelf: 'flex-start',
                          backgroundColor: `${hue}22`,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                          borderRadius: 999,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: hue }}>
                          {routine.goal_tag ?? 'ENERGY'}
                        </Text>
                      </View>
                      <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
                        {routine.name}
                      </Text>
                      {routine.description ? (
                        <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
                          {routine.description}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={async () => {
                        playSound('tap');
                        await data.removeRoutineById(routine.id);
                      }}
                      style={{ padding: 6, opacity: 0.55 }}
                    >
                      <MaterialIcons name="delete-outline" size={20} color={palette.inkMuted} />
                    </Pressable>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {routine.exercises.slice(0, 5).map((ex) => (
                      <View
                        key={ex.id}
                        style={{
                          backgroundColor: palette.surfaceAlt,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 12,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: palette.inkSoft }}>
                          {ex.name}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <ClayButton
                    label="Launch Live Session"
                    icon="bolt"
                    color={hue}
                    shadowColor="rgba(0,0,0,0.25)"
                    onPress={() => startSession(routine)}
                  />
                </ClayCard>
              );
            })}
          </View>
        )}
      </View>

      {/* RECENT LOGS */}
      {data.workoutLogs.length > 0 ? (
        <ClayCard style={{ padding: 20, gap: 12 }}>
          <SectionHeader title="Victory Log" subtitle="Recent Arena finishes" />
          <View style={{ gap: 8 }}>
            {data.workoutLogs.slice(0, 5).map((log) => (
              <View
                key={log.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: 18,
                  backgroundColor: palette.surfaceAlt,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <MaterialIcons name="emoji-events" size={20} color={palette.gold} />
                  <View>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: palette.ink }}>
                      {log.routine_name ?? 'Arena Session'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: palette.inkMuted }}>
                      {new Date(log.completed_at).toLocaleDateString()} ·{' '}
                      {log.duration_seconds ? `${Math.max(1, Math.round(log.duration_seconds / 60))} min` : 'Logged'}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '900', color: palette.mint }}>+60 XP</Text>
              </View>
            ))}
          </View>
        </ClayCard>
      ) : null}

      {/* CUSTOM ROUTINE MODAL */}
      <Modal visible={creatorOpen} transparent animationType="fade" onRequestClose={() => setCreatorOpen(false)}>
        <Pressable
          onPress={() => setCreatorOpen(false)}
          style={{
            flex: 1,
            backgroundColor: 'rgba(18,12,32,0.58)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 480,
              backgroundColor: palette.surface,
              borderRadius: 32,
              padding: 24,
              borderWidth: 2,
              borderColor: palette.surfaceBorder,
              borderBottomWidth: 7,
              borderBottomColor: palette.surfaceBevel,
              gap: 14,
            }}
          >
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 25, fontWeight: '700', color: palette.ink }}>
              ⚡ Craft Arena Routine
            </Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Routine name (e.g. Kettlebell Spark)"
              placeholderTextColor={palette.inkMuted}
              style={{
                backgroundColor: palette.surfaceAlt,
                borderRadius: 16,
                padding: 14,
                fontSize: 15,
                fontWeight: '700',
                color: palette.ink,
              }}
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Short vibe / note"
              placeholderTextColor={palette.inkMuted}
              style={{
                backgroundColor: palette.surfaceAlt,
                borderRadius: 16,
                padding: 14,
                fontSize: 15,
                fontWeight: '700',
                color: palette.ink,
              }}
            />
            <TextInput
              value={newExercises}
              onChangeText={setNewExercises}
              placeholder="Exercises separated by commas"
              placeholderTextColor={palette.inkMuted}
              style={{
                backgroundColor: palette.surfaceAlt,
                borderRadius: 16,
                padding: 14,
                fontSize: 14,
                fontWeight: '700',
                color: palette.ink,
              }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <ClayButton
                label="Cancel"
                color={palette.surfaceAlt}
                shadowColor={palette.surfaceBevel}
                textColor={palette.ink}
                onPress={() => setCreatorOpen(false)}
              />
              <ClayButton
                label="Save Routine"
                icon="check"
                color={palette.coral}
                shadowColor={palette.coralDark}
                disabled={!newName.trim()}
                onPress={() => void handleCreateRoutine()}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
