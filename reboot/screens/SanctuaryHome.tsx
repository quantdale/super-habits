import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  type ImageStyle,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_ART } from '@/reboot/assets';
import {
  KickerLabel,
  RitualCheckButton,
  SuperSquiggle,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { LowPolyPlantSpecimen } from '@/reboot/components/botanical/LowPolyPlantSpecimen';
import { TOTAL_SPECIES_COUNT } from '@/reboot/progression/taskConservatory';
import type { AppDestination } from '@/core/providers/navigationContext';
import type { Habit, HabitIcon, Todo } from '@/core/db/types';

const HABIT_ION_ICONS: Record<HabitIcon, keyof typeof Ionicons.glyphMap> = {
  'wb-sunny': 'sunny',
  'water-drop': 'water',
  'menu-book': 'book',
  'self-improvement': 'body',
  'fitness-center': 'barbell',
  bedtime: 'moon',
  'check-circle': 'checkmark-circle',
  favorite: 'heart',
  'local-drink': 'water',
  coffee: 'cafe',
  psychology: 'sparkles',
  spa: 'leaf',
};

function getHabitIonIcon(icon: HabitIcon): keyof typeof Ionicons.glyphMap {
  return HABIT_ION_ICONS[icon] ?? 'sparkles';
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDateLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function weekdayLetter(dateKey: string): string {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()] ?? '';
}

function getPipQuote(
  energy: number,
  habitsDone: number,
  habitsTotal: number,
  focusMin: number,
): string {
  if (habitsTotal === 0)
    return 'Plant one small habit or load a Demo Day to bring your valley to life.';
  if (habitsDone >= habitsTotal && habitsTotal > 0) {
    return 'Every daily ritual is blooming today — calm, steady momentum.';
  }
  if (energy >= 65) return 'You’re in a lovely rhythm — one crisp focus sprint seals the day.';
  if (focusMin > 0) return `${focusMin}m of deep focus banked. Ready for your next small win?`;
  return 'Start with one gentle win. Small steps grow whole worlds.';
}

export function SanctuaryHome({
  onNavigate,
  onOpenQuickAdd,
  onLaunchFocus,
  onRequestDemoDay,
}: {
  onNavigate: (section: AppDestination) => void;
  onOpenQuickAdd: () => void;
  onLaunchFocus: (todo?: Todo | null) => void;
  onRequestDemoDay: () => void;
}) {
  const { palette, themeId } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, triggerMilestone, showError, reduceMotion } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 900;
  const isCompact = width < 560;

  const [quickTaskText, setQuickTaskText] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const addingTaskRef = useRef(false);
  const [showCompletedHabits, setShowCompletedHabits] = useState(false);
  const [showRhythmStrip, setShowRhythmStrip] = useState(false);

  const habitsTotal = data.dueHabits.length;
  const pendingHabits = useMemo(
    () => data.dueHabits.filter((h) => (data.todayHabitCounts[h.id] ?? 0) < h.target_per_day),
    [data.dueHabits, data.todayHabitCounts],
  );
  const completedHabits = useMemo(
    () => data.dueHabits.filter((h) => (data.todayHabitCounts[h.id] ?? 0) >= h.target_per_day),
    [data.dueHabits, data.todayHabitCounts],
  );
  const activeTodos = useMemo(
    () => data.todos.filter((t) => !t.completed && (!t.due_date || t.due_date <= data.todayKey)),
    [data.todos, data.todayKey],
  );
  const todayTaskTotal = activeTodos.length + data.todosDoneToday;
  const calorieGoal = data.calorieGoal?.calories || 2150;

  const last7Days = useMemo(() => {
    return data.mosaic28.slice(-7).map((c) => ({
      dateKey: c.dateKey,
      label: weekdayLetter(c.dateKey),
      active: c.intensity > 0,
      isToday: c.dateKey === data.todayKey,
    }));
  }, [data.mosaic28, data.todayKey]);

  const almanac = data.almanacToday;
  const isFestivalDay = almanac.activeMonument.kind === 'festival';
  const festivalLabel = isFestivalDay ? (almanac.activeMonument.occasionName ?? 'Festival') : null;
  const almanacPillText = almanac.isCollectedToday
    ? `${almanac.activeMonument.name} · Collected ✨`
    : `${almanac.activeMonument.name} · ${almanac.structuralStage}/16`;

  const activePlant = data.taskConservatory.activePlant;
  const plantPillText = `${activePlant.species.name} · ${activePlant.growthStep}/20`;

  const handlePopHabit = async (habit: Habit) => {
    const wasAllDone = habitsTotal > 0 && data.habitsDoneToday >= habitsTotal;
    const willBeAllDone =
      !wasAllDone &&
      (data.todayHabitCounts[habit.id] ?? 0) + 1 >= habit.target_per_day &&
      data.habitsDoneToday + 1 >= habitsTotal;

    try {
      const res = await data.popHabit(habit);
      if (!res.applied) return;
      if (res.justFinished && willBeAllDone) {
        triggerMilestone({
          title: 'All Daily Rituals Complete!',
          subtitle: `You completed every due habit (${habitsTotal}/${habitsTotal}) for ${almanac.activeMonument.name} today.`,
          badgeKind: 'bloom',
          accentColor: palette.green,
          ctaLabel: 'Celebrate & Continue',
        });
      } else if (res.justFinished) {
        playSound('combo');
        triggerBurst({
          title: `${habit.name} complete!`,
          subtitle: 'Your Almanac monument & streak just advanced',
          color: habit.color || palette.green,
          celebratePip: true,
        });
      } else {
        playSound('combo');
      }
    } catch (err) {
      showError(
        'Could not check in habit',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  };

  const handleUnpopHabit = async (habit: Habit) => {
    try {
      await data.unpopHabit(habit);
    } catch (err) {
      showError(
        'Could not undo check-in',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  };

  const handleToggleTodo = async (todo: Todo) => {
    try {
      const done = await data.flipTodo(todo);
      if (done) {
        playSound('combo');
        triggerBurst({
          title: 'Task knocked out!',
          subtitle: todo.title,
          color: palette.coral,
          celebratePip: true,
        });
      } else {
        playSound('tap');
      }
    } catch (err) {
      showError('Could not update task', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const handleInlineAddTask = async () => {
    const title = quickTaskText.trim();
    if (!title || addingTaskRef.current) return;
    addingTaskRef.current = true;
    setAddingTask(true);
    try {
      await data.createTodo({ title, priority: 'normal' });
      setQuickTaskText('');
      playSound('pop');
      triggerBurst({ title: 'Added to Today', subtitle: title, color: palette.blue });
    } catch (err) {
      showError('Could not add task', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      addingTaskRef.current = false;
      setAddingTask(false);
    }
  };

  const heroArt =
    themeId === 'obsidian'
      ? STUDIO_ART.heroValleyNight
      : themeId === 'terrarium'
        ? STUDIO_ART.heroValleyMoss
        : themeId === 'sunset'
          ? STUDIO_ART.heroValleyCanyon
          : STUDIO_ART.heroValleyDay;

  const heroBaseBg =
    themeId === 'obsidian'
      ? '#131626'
      : themeId === 'terrarium'
        ? '#E7EFE7'
        : themeId === 'sunset'
          ? '#FBF0E2'
          : '#F5EFE5';

  const heroOverlayColors: [string, string, string] =
    themeId === 'obsidian'
      ? ['rgba(16, 19, 34, 0.90)', 'rgba(16, 19, 34, 0.50)', 'rgba(16, 19, 34, 0)']
      : themeId === 'terrarium'
        ? ['rgba(235, 242, 234, 0.90)', 'rgba(235, 242, 234, 0.46)', 'rgba(235, 242, 234, 0)']
        : themeId === 'sunset'
          ? ['rgba(250, 240, 228, 0.90)', 'rgba(250, 240, 228, 0.46)', 'rgba(250, 240, 228, 0)']
          : ['rgba(245, 239, 229, 0.90)', 'rgba(245, 239, 229, 0.46)', 'rgba(245, 239, 229, 0)'];

  const pipQuote = getPipQuote(
    data.energyScore,
    data.habitsDoneToday,
    habitsTotal,
    data.focusMinutesToday,
  );

  const pulseItems: {
    id: AppDestination;
    label: string;
    value: string;
    dot: string;
  }[] = [
    {
      id: 'habits',
      label: 'Habits',
      value: `${data.habitsDoneToday}/${habitsTotal}`,
      dot: palette.green,
    },
    {
      id: 'todos',
      label: 'Tasks',
      value: `${data.todosDoneToday}/${todayTaskTotal}`,
      dot: palette.blue,
    },
    { id: 'calories', label: 'Fuel', value: `${data.caloriesToday} kcal`, dot: palette.amber },
    { id: 'pomodoro', label: 'Focus', value: `${data.focusMinutesToday}m`, dot: palette.violet },
  ];

  const renderHabitRow = (habit: Habit) => {
    const count = data.todayHabitCounts[habit.id] ?? 0;
    const done = count >= habit.target_per_day;
    const color = habit.color || palette.green;
    return (
      <View
        key={habit.id}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: 11,
          borderRadius: 16,
          backgroundColor: done ? `${color}12` : palette.surfaceSubtle,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              backgroundColor: done ? `${color}22` : `${color}14`,
              borderWidth: 1.5,
              borderColor: done ? color : `${color}3D`,
              borderBottomWidth: 2.5,
              borderBottomColor: done ? color : `${color}55`,
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <Ionicons name={getHabitIonIcon(habit.icon)} size={18} color={color} />
            <View
              style={{
                position: 'absolute',
                bottom: -2,
                right: -2,
                width: 11,
                height: 11,
                borderRadius: 99,
                borderWidth: 2,
                borderColor: palette.surface,
                backgroundColor: done ? color : count > 0 ? `${color}99` : palette.borderStrong,
              }}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '700',
                fontSize: 15,
                color: done ? palette.inkSoft : palette.ink,
              }}
              numberOfLines={1}
            >
              {habit.name}
            </Text>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: done ? color : palette.inkMuted,
                marginTop: 1,
              }}
            >
              {count}/{habit.target_per_day} {habit.unit ?? 'today'}
            </Text>
          </View>
        </View>
        <View style={{ minWidth: isCompact ? 124 : 148, flexShrink: 0 }}>
          <RitualCheckButton
            done={done}
            color={color}
            progressLabel={
              habit.target_per_day > 1 ? `+1 (${count}/${habit.target_per_day})` : 'Done'
            }
            onComplete={() => void handlePopHabit(habit)}
            onUndo={count > 0 ? () => void handleUnpopHabit(habit) : undefined}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={{ gap: 22 }}>
      {/* ================================================================= */}
      {/* ZONE 1: SERENE LOW-POLY VALLEY HERO + INLINE DAILY PULSE          */}
      {/* ================================================================= */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          backgroundColor: heroBaseBg,
        }}
      >
        <View style={{ position: 'relative', minHeight: isCompact ? undefined : 272 }}>
          {isCompact ? (
            <View
              style={{
                width: '100%',
                height: 180,
                overflow: 'hidden',
                backgroundColor: heroBaseBg,
              }}
            >
              <Image
                source={heroArt}
                style={[
                  { width: '100%', height: '100%' },
                  Platform.OS === 'web'
                    ? ({ objectPosition: 'right 20%' } as unknown as ImageStyle)
                    : null,
                ]}
                resizeMode="cover"
              />
            </View>
          ) : (
            <>
              <Image
                source={heroArt}
                style={[
                  StyleSheet.absoluteFillObject,
                  { width: '100%', height: '100%' },
                  Platform.OS === 'web'
                    ? ({ objectPosition: 'right 18%' } as unknown as ImageStyle)
                    : null,
                ]}
                resizeMode="cover"
              />
              <LinearGradient
                colors={heroOverlayColors}
                locations={[0, 0.45, 0.74]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFillObject}
                pointerEvents="none"
              />
            </>
          )}

          <View
            style={{
              padding: isCompact ? 20 : 28,
              justifyContent: 'space-between',
              minHeight: isCompact ? undefined : 272,
              maxWidth: isWide ? '56%' : '100%',
              gap: 14,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.inkSoft,
                letterSpacing: 0.7,
              }}
            >
              {getDateLabel().toUpperCase()}
            </Text>

            <View>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: isCompact ? 32 : 42,
                  lineHeight: isCompact ? 36 : 46,
                  letterSpacing: -1.1,
                  color: palette.ink,
                }}
              >
                {getGreeting()}.
              </Text>
              <View style={{ marginTop: 4 }}>
                <SuperSquiggle color={palette.coral} width={104} height={11} />
              </View>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 15,
                  lineHeight: 22,
                  color: palette.inkSoft,
                  marginTop: 8,
                  maxWidth: 400,
                }}
              >
                {pipQuote}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              {data.isEmptyWorkspace ? (
                <TactileButton
                  label={data.seeding ? 'Planting...' : 'Try a Demo Day'}
                  icon="sparkles"
                  tone="green"
                  size="md"
                  disabled={data.seeding}
                  onPress={() => {
                    playSound('tap');
                    onRequestDemoDay();
                  }}
                />
              ) : (
                <TactileButton
                  label={`Start ${data.pomodoroDefaultMinutes}m Focus`}
                  icon="play"
                  tone="coral"
                  size="md"
                  onPress={() => onLaunchFocus(activeTodos[0] ?? null)}
                />
              )}
              <TactileButton
                label="Quick Add"
                icon="add"
                tone="surface"
                size="md"
                onPress={onOpenQuickAdd}
              />
            </View>
          </View>
        </View>

        {/* SINGLE QUIET INLINE PULSE BAR (replaces 4 separate KPI cards!) */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            paddingHorizontal: isCompact ? 16 : 26,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.surface,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: isCompact ? 10 : 16,
              flexShrink: 1,
            }}
          >
            {pulseItems.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  playSound('tap');
                  onNavigate(item.id);
                }}
                style={[
                  { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <View
                  style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: item.dot }}
                />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12,
                    color: palette.inkMuted,
                  }}
                >
                  {item.label}
                </Text>
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: palette.ink,
                  }}
                >
                  {item.value}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() => {
              playSound('tick');
              setShowRhythmStrip((v) => !v);
            }}
            accessibilityLabel="Toggle daily energy and 7-day rhythm"
            style={[
              { flexDirection: 'row', alignItems: 'center', gap: 10 },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="flash" size={12} color={palette.amber} />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: palette.ink,
                }}
              >
                {data.energyScore}%
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="flame" size={13} color={palette.coral} />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: palette.coral,
                }}
              >
                {data.streakDays}d
              </Text>
            </View>
            <Ionicons
              name={showRhythmStrip ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={palette.inkMuted}
            />
          </Pressable>
        </View>

        {/* PROGRESSIVE DISCLOSURE: 7-Day Rhythm & Pip Companion Strip (collapsed by default) */}
        {showRhythmStrip ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
              paddingHorizontal: isCompact ? 16 : 26,
              paddingVertical: 14,
              borderTopWidth: 1,
              borderTopColor: palette.border,
              backgroundColor: palette.surfaceSubtle,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Image
                source={palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip}
                style={{ width: 40, height: 40, borderRadius: 12 }}
                resizeMode="cover"
              />
              <View>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 14,
                    color: palette.ink,
                  }}
                >
                  Level {data.level} · {data.energyScore}% Daily Energy
                </Text>
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '700',
                    fontSize: 11,
                    color: palette.inkMuted,
                  }}
                >
                  {data.xpIntoLevel} / {data.xpForNextLevel} XP to next level
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {last7Days.map((day) => (
                <View key={day.dateKey} style={{ alignItems: 'center', gap: 3 }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 99,
                      backgroundColor: day.active ? palette.volt : palette.surface,
                      borderWidth: day.isToday ? 1.5 : 1,
                      borderColor: day.isToday ? palette.ink : palette.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name="flash"
                      size={13}
                      color={day.active ? '#161A04' : palette.inkMuted}
                    />
                  </View>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: day.isToday ? '800' : '600',
                      fontSize: 10,
                      color: palette.inkMuted,
                    }}
                  >
                    {day.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </TactileCard>

      {/* ================================================================= */}
      {/* ZONE 2: CLEAN TWO-COLUMN DAILY FOCUS (HABITS + TASKS ONLY)        */}
      {/* ================================================================= */}
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'flex-start',
          gap: 20,
        }}
      >
        {/* LEFT: TODAY'S HABITS */}
        <TactileCard
          variant="raised"
          containerStyle={{ flex: isWide ? 1.05 : undefined, width: isWide ? undefined : '100%' }}
          style={{ padding: 20, gap: 14 }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flexShrink: 1 }}>
              <KickerLabel color={palette.green}>HABITS</KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 20,
                  color: palette.ink,
                  marginTop: 1,
                }}
              >
                {pendingHabits.length > 0
                  ? `${pendingHabits.length} left today`
                  : habitsTotal > 0
                    ? 'All rituals complete'
                    : data.restDayHabits.length > 0
                      ? 'Rest day in the Almanac'
                      : 'Start your Almanac'}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                playSound('tap');
                onNavigate('habits');
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open Habits Architectural Almanac: ${
                festivalLabel ? `${festivalLabel} festival, ` : ''
              }${almanac.activeMonument.name}, ${
                almanac.isCollectedToday
                  ? 'collected today'
                  : `stage ${almanac.structuralStage} of 16`
              }`}
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 44,
                  maxWidth: '100%',
                  flexShrink: 1,
                  paddingVertical: 4,
                  paddingLeft: 6,
                  paddingRight: 11,
                  borderRadius: 14,
                  backgroundColor: palette.surface,
                  borderWidth: 1,
                  borderColor: almanac.isCollectedToday
                    ? `${palette.green}66`
                    : isFestivalDay
                      ? `${palette.amber}77`
                      : palette.border,
                  opacity: pressed ? 0.86 : 1,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <MonumentMedallion
                monument={almanac.activeMonument}
                size={34}
                structuralStage={almanac.structuralStage}
                embellishmentTier={almanac.embellishmentTier}
              />
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                {festivalLabel ? (
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10,
                      letterSpacing: 0.4,
                      color: palette.isDark ? palette.amber : palette.coral,
                    }}
                    numberOfLines={1}
                  >
                    {`FESTIVAL · ${festivalLabel.toUpperCase()}`}
                  </Text>
                ) : null}
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: almanac.isCollectedToday
                      ? palette.isDark
                        ? palette.green
                        : palette.greenDeep
                      : palette.ink,
                  }}
                  numberOfLines={1}
                >
                  {almanacPillText}
                </Text>
              </View>
              <Ionicons
                name="arrow-forward"
                size={13}
                color={palette.isDark ? palette.green : palette.greenDeep}
              />
            </Pressable>
          </View>

          {habitsTotal === 0 ? (
            <View style={{ paddingVertical: 14, gap: 10, alignItems: 'center' }}>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 14,
                  color: palette.inkMuted,
                  textAlign: 'center',
                }}
              >
                {data.restDayHabits.length > 0
                  ? `${data.restDayHabits.length} scheduled habit${data.restDayHabits.length === 1 ? ' is' : 's are'} resting today.`
                  : `Add your first daily habit to raise ${almanac.activeMonument.name} across 16 architectural stages.`}
              </Text>
              <TactileButton
                label={data.restDayHabits.length > 0 ? 'Open Almanac' : 'Add First Habit'}
                icon="sparkles"
                tone="green"
                size="md"
                onPress={() => onNavigate('habits')}
              />
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {pendingHabits.slice(0, 5).map(renderHabitRow)}

              {completedHabits.length > 0 ? (
                <View style={{ marginTop: 4, gap: 8 }}>
                  <Pressable
                    onPress={() => {
                      playSound('tick');
                      setShowCompletedHabits((v) => !v);
                    }}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        minHeight: 44,
                        paddingVertical: 6,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons
                      name={showCompletedHabits ? 'chevron-down' : 'chevron-forward'}
                      size={14}
                      color={palette.inkMuted}
                    />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 12,
                        color: palette.inkMuted,
                      }}
                    >
                      Completed today ({completedHabits.length})
                    </Text>
                  </Pressable>
                  {showCompletedHabits ? completedHabits.map(renderHabitRow) : null}
                </View>
              ) : null}
            </View>
          )}
        </TactileCard>

        {/* RIGHT: TODAY'S TASKS */}
        <TactileCard
          variant="raised"
          containerStyle={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%' }}
          style={{ padding: 20, gap: 14 }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flexShrink: 1 }}>
              <KickerLabel color={palette.blue}>TASKS</KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 20,
                  color: palette.ink,
                  marginTop: 1,
                }}
              >
                {activeTodos.length > 0 ? `${activeTodos.length} open` : 'Clear slate'}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                playSound('tap');
                onNavigate('todos');
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open Tasks Botanical Conservatory: ${activePlant.species.name}, growth stage ${activePlant.growthStep} of 20`}
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 44,
                  maxWidth: '100%',
                  flexShrink: 1,
                  paddingVertical: 4,
                  paddingLeft: 6,
                  paddingRight: 11,
                  borderRadius: 14,
                  backgroundColor: palette.surface,
                  borderWidth: 1,
                  borderColor: palette.border,
                  opacity: pressed ? 0.86 : 1,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <LowPolyPlantSpecimen
                species={activePlant.species}
                growthStep={activePlant.growthStep}
                cultivarTier={activePlant.cultivarTier}
                size={36}
                instant
                reduceMotion={reduceMotion}
              />
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: palette.ink,
                  }}
                  numberOfLines={1}
                >
                  {plantPillText}
                </Text>
              </View>
              <Ionicons
                name="arrow-forward"
                size={13}
                color={palette.isDark ? palette.blue : palette.blueDeep}
              />
            </Pressable>
          </View>

          {/* Superlist-clean single-line task input */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 13,
              paddingVertical: 2,
              borderRadius: 14,
              backgroundColor: palette.surfaceSubtle,
            }}
          >
            <Ionicons name="add" size={18} color={palette.blue} />
            <TextInput
              value={quickTaskText}
              onChangeText={setQuickTaskText}
              onSubmitEditing={() => void handleInlineAddTask()}
              placeholder="Add a task and press Enter..."
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                minHeight: 44,
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 14,
                color: palette.ink,
                paddingVertical: 10,
              }}
            />
            {quickTaskText.trim().length > 0 ? (
              <TactileButton
                label={addingTask ? 'Adding...' : 'Add'}
                tone="blue"
                size="md"
                disabled={addingTask}
                onPress={() => void handleInlineAddTask()}
              />
            ) : null}
          </View>

          {activeTodos.length === 0 ? (
            <View style={{ paddingVertical: 14, alignItems: 'center' }}>
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 14,
                  color: palette.inkMuted,
                }}
              >
                All caught up — drop a task above whenever inspiration strikes.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {activeTodos.slice(0, 5).map((todo) => {
                const pColor =
                  todo.priority === 'urgent'
                    ? palette.coral
                    : todo.priority === 'low'
                      ? palette.green
                      : palette.blue;
                return (
                  <View
                    key={todo.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 4,
                      paddingHorizontal: 6,
                      borderRadius: 14,
                      backgroundColor: palette.surfaceSubtle,
                    }}
                  >
                    <Pressable
                      onPress={() => void handleToggleTodo(todo)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: false }}
                      aria-checked={false}
                      accessibilityLabel={`Complete ${todo.title}`}
                      {...(Platform.OS === 'web'
                        ? ({
                            onKeyDown: (event: { key?: string; preventDefault?: () => void }) => {
                              if (event.key === ' ' || event.key === 'Spacebar') {
                                event.preventDefault?.();
                                void handleToggleTodo(todo);
                              }
                            },
                          } as object)
                        : {})}
                      style={[
                        {
                          width: 44,
                          height: 44,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 8,
                          borderWidth: 2,
                          borderColor: pColor,
                          backgroundColor: palette.surface,
                        }}
                      />
                    </Pressable>
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 14,
                        color: palette.ink,
                      }}
                      numberOfLines={1}
                    >
                      {todo.title}
                    </Text>
                    <Pressable
                      onPress={() => {
                        playSound('tap');
                        onLaunchFocus(todo);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Focus on ${todo.title}`}
                      style={[
                        {
                          width: 44,
                          height: 44,
                          borderRadius: 99,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 99,
                          backgroundColor: palette.violetSoft,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="timer-outline" size={15} color={palette.violet} />
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </TactileCard>
      </View>

      {/* ================================================================= */}
      {/* ZONE 3: QUIET STUDIO SHORTCUT STRIP (replaces 4 heavy cards)      */}
      {/* ================================================================= */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {[
          {
            id: 'workout' as AppDestination,
            label: 'Workout Arena',
            meta: `${data.workoutsThisWeek} this week`,
            icon: 'barbell-outline' as const,
            color: palette.coral,
          },
          {
            id: 'calories' as AppDestination,
            label: 'Nutrition Table',
            meta: `${data.caloriesToday} / ${calorieGoal} kcal`,
            icon: 'restaurant-outline' as const,
            color: palette.amber,
          },
          {
            id: 'pomodoro' as AppDestination,
            label: 'Focus Observatory',
            meta: `${data.focusMinutesToday}m today`,
            icon: 'timer-outline' as const,
            color: palette.violet,
          },
          {
            id: 'momentum' as AppDestination,
            label: 'Passport & Relics',
            meta: `${data.almanacCollection.totalEarnedCount}/${data.almanacCollection.totalMonumentsCount} monuments · ${data.taskConservatory.uniqueDiscoveredCount}/${TOTAL_SPECIES_COUNT} plants`,
            icon: 'trophy-outline' as const,
            color: palette.green,
          },
        ].map((studio) => (
          <Pressable
            key={studio.id}
            onPress={() => {
              playSound('tap');
              onNavigate(studio.id);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${studio.label}, ${studio.meta}`}
            style={[
              {
                flex: 1,
                minWidth: isCompact ? '47%' : 175,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 16,
                backgroundColor: palette.surfaceRaised,
                borderWidth: 1,
                borderColor: palette.border,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: `${studio.color}18`,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Ionicons name={studio.icon} size={17} color={studio.color} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 13.5,
                  color: palette.ink,
                }}
                numberOfLines={1}
              >
                {studio.label}
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '700',
                  fontSize: 11,
                  color: palette.inkMuted,
                }}
                numberOfLines={2}
              >
                {studio.meta}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
