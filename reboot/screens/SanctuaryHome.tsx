import React, { useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { STUDIO_ART } from '@/reboot/assets';
import {
  GlossyProgressBar,
  KickerLabel,
  RitualCheckButton,
  StudioRing,
  SuperSquiggle,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import type { AppDestination } from '@/core/providers/navigationContext';
import type { Habit, Todo } from '@/core/db/types';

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

function getPipQuote(energy: number, habitsDone: number, habitsTotal: number, focusMin: number): string {
  if (habitsTotal === 0) return 'Plant your first habit or load a Demo Day — let’s build something joyful!';
  if (habitsDone >= habitsTotal && habitsTotal > 0) {
    return 'Every single daily ritual is blooming! You’re radiating pure momentum today.';
  }
  if (energy >= 65) return `Energy is at ${energy}% — one crisp focus sprint will lock in an unforgettable day.`;
  if (focusMin > 0) return `Already ${focusMin}m of deep focus banked! Ready to pop the next habit?`;
  return 'Small tactile wins stack up fast. Pick one easy ritual and feel the spark!';
}

export function SanctuaryHome({
  onNavigate,
  onOpenQuickAdd,
  onLaunchFocus,
}: {
  onNavigate: (section: AppDestination) => void;
  onOpenQuickAdd: () => void;
  onLaunchFocus: (todo?: Todo | null) => void;
}) {
  const { palette, themeId } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 920;
  const isCompact = width < 560;

  const [quickTaskText, setQuickTaskText] = useState('');

  const habitsTotal = data.habits.length;
  const habitsRatio = habitsTotal > 0 ? data.habitsDoneToday / habitsTotal : 0;
  const activeTodos = useMemo(() => data.todos.filter((t) => !t.completed), [data.todos]);
  const calorieGoal = Math.max(1200, data.calorieGoal?.calories || 2150);
  const calorieRatio = Math.min(1, data.caloriesToday / calorieGoal);

  const last7Days = useMemo(() => {
    return data.mosaic28.slice(-7).map((c) => ({
      dateKey: c.dateKey,
      label: weekdayLetter(c.dateKey),
      active: c.intensity > 0,
      isToday: c.dateKey === data.todayKey,
    }));
  }, [data.mosaic28, data.todayKey]);

  const handlePopHabit = async (habit: Habit) => {
    const wasAllDone = habitsTotal > 0 && data.habitsDoneToday >= habitsTotal;
    const willBeAllDone =
      !wasAllDone &&
      (data.todayHabitCounts[habit.id] ?? 0) + 1 >= habit.target_per_day &&
      data.habitsDoneToday + 1 >= habitsTotal;

    const res = await data.popHabit(habit);
    if (res.justFinished && willBeAllDone) {
      triggerMilestone({
        title: 'All Daily Rituals Blooming!',
        subtitle: `You nurtured every single habit (${habitsTotal}/${habitsTotal}) today. Pip is thrilled!`,
        xp: 75,
        badgeKind: 'bloom',
        accentColor: palette.green,
        ctaLabel: 'Celebrate & Continue',
      });
    } else if (res.justFinished) {
      playSound('combo');
      triggerBurst({
        title: `${habit.name} complete!`,
        subtitle: 'Your garden & streak just leveled up',
        xp: 25,
        color: habit.color || palette.green,
        celebratePip: true,
      });
    } else {
      playSound('combo');
    }
  };

  const handleToggleTodo = async (todo: Todo) => {
    const done = await data.flipTodo(todo);
    if (done) {
      playSound('combo');
      triggerBurst({
        title: 'Task knocked out!',
        subtitle: todo.title,
        xp: 20,
        color: palette.coral,
        celebratePip: true,
      });
    } else {
      playSound('tap');
    }
  };

  const handleInlineAddTask = async () => {
    const title = quickTaskText.trim();
    if (!title) return;
    setQuickTaskText('');
    await data.createTodo({ title, priority: 'normal' });
    playSound('pop');
    triggerBurst({ title: 'Added to Today', subtitle: title, xp: 5, color: palette.blue });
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
      ? ['rgba(16, 19, 34, 0.88)', 'rgba(16, 19, 34, 0.48)', 'rgba(16, 19, 34, 0)']
      : themeId === 'terrarium'
        ? ['rgba(235, 242, 234, 0.88)', 'rgba(235, 242, 234, 0.44)', 'rgba(235, 242, 234, 0)']
        : themeId === 'sunset'
          ? ['rgba(250, 240, 228, 0.88)', 'rgba(250, 240, 228, 0.44)', 'rgba(250, 240, 228, 0)']
          : ['rgba(245, 239, 229, 0.88)', 'rgba(245, 239, 229, 0.44)', 'rgba(245, 239, 229, 0)'];

  const pipQuote = getPipQuote(data.energyScore, data.habitsDoneToday, habitsTotal, data.focusMinutesToday);

  const studioPortals: {
    id: AppDestination;
    title: string;
    metric: string;
    detail: string;
    accent: string;
    soft: string;
    art: any;
  }[] = [
    {
      id: 'pomodoro',
      title: 'Focus Observatory',
      metric: `${data.focusMinutesToday}m`,
      detail: 'deep work banked',
      accent: palette.violet,
      soft: palette.violetSoft,
      art: STUDIO_ART.focusObservatory,
    },
    {
      id: 'workout',
      title: 'Workout Summit',
      metric: `${data.workoutsThisWeek}`,
      detail: data.workoutsThisWeek === 1 ? 'session this week' : 'sessions this week',
      accent: palette.coral,
      soft: palette.coralSoft,
      art: STUDIO_ART.workoutSummit,
    },
    {
      id: 'calories',
      title: 'Nutrition Orchard',
      metric: `${data.caloriesToday}`,
      detail: `of ${calorieGoal} kcal`,
      accent: palette.amber,
      soft: palette.amberSoft,
      art: STUDIO_ART.nutritionOrchard,
    },
    {
      id: 'momentum',
      title: 'Trophy Monument',
      metric: `Lv ${data.level}`,
      detail: `${data.xpTotal} XP earned`,
      accent: palette.green,
      soft: palette.greenSoft,
      art: STUDIO_ART.passportMonument,
    },
  ];

  return (
    <View style={{ gap: 22 }}>
      {/* HERO MATTE LOW-POLY VALLEY SANCTUARY STAGE */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          minHeight: isCompact ? undefined : 334,
          backgroundColor: heroBaseBg,
        }}
      >
        {isCompact ? (
          <View style={{ width: '100%', height: 210, overflow: 'hidden', backgroundColor: heroBaseBg }}>
            <Image
              source={heroArt}
              style={[
                { width: '100%', height: '100%' },
                Platform.OS === 'web' ? ({ objectPosition: 'right 20%' } as any) : null,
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
                {
                  width: '100%',
                  height: '100%',
                },
                Platform.OS === 'web' ? ({ objectPosition: 'right 18%' } as any) : null,
              ]}
              resizeMode="cover"
            />

            {/* Gentle atmospheric edge fade only behind left copy so the low-poly architecture stands crisp */}
            <LinearGradient
              colors={heroOverlayColors}
              locations={[0, 0.44, 0.72]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFillObject}
              pointerEvents="none"
            />
          </>
        )}

        <View
          style={{
            padding: isCompact ? 20 : 30,
            justifyContent: 'space-between',
            minHeight: isCompact ? undefined : 300,
            maxWidth: isWide ? '56%' : '100%',
            gap: 16,
          }}
        >
          {/* Top Kicker Row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.85)',
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Ionicons name="sunny" size={14} color={palette.amber} />
              <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 12, color: palette.ink }}>
                {getDateLabel()}
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: palette.coralSoft,
                borderWidth: 1,
                borderColor: `${palette.coral}35`,
              }}
            >
              <Ionicons name="flame" size={14} color={palette.coral} />
              <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: palette.coral }}>
                {data.streakDays}d streak
              </Text>
            </View>
          </View>

          {/* Hero Editorial Title */}
          <View>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: isCompact ? 34 : 44,
                lineHeight: isCompact ? 38 : 48,
                letterSpacing: -1.2,
                color: palette.ink,
              }}
            >
              {getGreeting()}.
            </Text>
            <View style={{ marginTop: 4 }}>
              <SuperSquiggle color={palette.coral} width={118} height={12} />
            </View>
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: 'italic',
                fontSize: 16,
                lineHeight: 23,
                color: palette.inkSoft,
                marginTop: 8,
                maxWidth: 420,
              }}
            >
              {pipQuote}
            </Text>
          </View>

          {/* Hero Action Bar */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <TactileButton
              label="Start 25m Focus"
              icon="play"
              tone="coral"
              size="md"
              onPress={() => onLaunchFocus(activeTodos[0] ?? null)}
            />
            <TactileButton
              label="Quick Capture"
              icon="add"
              tone="surface"
              size="md"
              onPress={onOpenQuickAdd}
            />
            {data.isEmptyWorkspace ? (
              <TactileButton
                label={data.seeding ? 'Planting...' : 'Load Demo Day'}
                icon="sparkles"
                tone="green"
                size="md"
                disabled={data.seeding}
                onPress={() => {
                  playSound('fanfare');
                  void data.seedPlaygroundData();
                }}
              />
            ) : null}
          </View>
        </View>
      </TactileCard>

      {/* LIVE DAILY PULSE BAR (4 CRISP METRIC STRIPS) */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <TactileCard
          variant="raised"
          onPress={() => onNavigate('habits')}
          containerStyle={{ flex: 1, minWidth: 165 }}
          style={{ padding: 16, gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <KickerLabel color={palette.green}>HABITS</KickerLabel>
            <Ionicons name="leaf" size={16} color={palette.green} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 28, color: palette.ink }}>
              {data.habitsDoneToday}
            </Text>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 15, color: palette.inkMuted }}>
              /{habitsTotal}
            </Text>
          </View>
          <GlossyProgressBar ratio={habitsRatio} color={palette.green} height={10} />
        </TactileCard>

        <TactileCard
          variant="raised"
          onPress={() => onNavigate('todos')}
          containerStyle={{ flex: 1, minWidth: 165 }}
          style={{ padding: 16, gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <KickerLabel color={palette.blue}>TASKS</KickerLabel>
            <Ionicons name="checkmark-circle" size={16} color={palette.blue} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 28, color: palette.ink }}>
              {data.todosDoneToday}
            </Text>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 15, color: palette.inkMuted }}>
              /{data.todos.length}
            </Text>
          </View>
          <GlossyProgressBar
            ratio={data.todos.length > 0 ? data.todosDoneToday / data.todos.length : 0}
            color={palette.blue}
            height={10}
          />
        </TactileCard>

        <TactileCard
          variant="raised"
          onPress={() => onNavigate('calories')}
          containerStyle={{ flex: 1, minWidth: 165 }}
          style={{ padding: 16, gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <KickerLabel color={palette.amber}>FUEL</KickerLabel>
            <Ionicons name="restaurant" size={16} color={palette.amber} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 28, color: palette.ink }}>
              {data.caloriesToday}
            </Text>
            <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 12, color: palette.inkMuted }}>
              kcal
            </Text>
          </View>
          <GlossyProgressBar ratio={calorieRatio} color={palette.amber} height={10} />
        </TactileCard>

        <TactileCard
          variant="raised"
          onPress={() => onNavigate('momentum')}
          containerStyle={{ flex: 1, minWidth: 165 }}
          style={{ padding: 16, gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <KickerLabel color={palette.coral}>DAILY ENERGY</KickerLabel>
            <Ionicons name="flash" size={16} color={palette.coral} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 28, color: palette.ink }}>
              {data.energyScore}%
            </Text>
            <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 12, color: palette.inkMuted }}>
              Lv {data.level}
            </Text>
          </View>
          <GlossyProgressBar ratio={data.energyScore / 100} color={palette.coral} height={10} />
        </TactileCard>
      </View>

      {/* MAIN TWO-COLUMN STUDIO WORKSPACE */}
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'flex-start',
          gap: 20,
        }}
      >
        {/* LEFT COLUMN: INTERACTIVE RITUALS + PRIORITY TASKS */}
        <View style={{ flex: isWide ? 1.45 : undefined, width: isWide ? undefined : '100%', gap: 20 }}>
          {/* TODAY'S RITUALS DECK */}
          <TactileCard variant="raised" style={{ padding: 22, gap: 16 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <View style={{ flexShrink: 1, minWidth: 180 }}>
                <KickerLabel color={palette.green}>TODAY’S RITUALS</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: isCompact ? 20 : 22,
                    color: palette.ink,
                    marginTop: 2,
                  }}
                >
                  Tap to nurture your streak
                </Text>
              </View>
              <TactileButton
                label="Garden"
                iconRight="arrow-forward"
                tone="surface"
                size="sm"
                onPress={() => onNavigate('habits')}
              />
            </View>

            {data.habits.length === 0 ? (
              <TactileCard variant="inset" style={{ padding: 22, alignItems: 'center', gap: 12 }}>
                <Text
                  style={{
                    fontFamily: SERIF_FONT,
                    fontStyle: 'italic',
                    fontSize: 15,
                    color: palette.inkSoft,
                    textAlign: 'center',
                  }}
                >
                  Your garden soil is fresh and ready. Plant a daily ritual or load a curated Demo Day!
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TactileButton
                    label="Plant First Habit"
                    icon="leaf"
                    tone="green"
                    size="sm"
                    onPress={() => onNavigate('habits')}
                  />
                  <TactileButton
                    label="Load Demo Day"
                    icon="sparkles"
                    tone="surface"
                    size="sm"
                    onPress={() => void data.seedPlaygroundData()}
                  />
                </View>
              </TactileCard>
            ) : (
              <View style={{ gap: 10 }}>
                {data.habits.slice(0, 5).map((habit) => {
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
                        padding: 12,
                        borderRadius: 18,
                        backgroundColor: done ? `${color}14` : palette.surfaceSubtle,
                        borderWidth: 1.5,
                        borderColor: done ? `${color}45` : 'transparent',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                        <View
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 14,
                            backgroundColor: color,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons name={done ? 'checkmark' : 'leaf'} size={20} color="#FFFFFF" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              fontFamily: DISPLAY_FONT,
                              fontWeight: '700',
                              fontSize: 16,
                              color: palette.ink,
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
                              marginTop: 2,
                            }}
                          >
                            {count}/{habit.target_per_day} {habit.unit ?? 'today'}
                          </Text>
                        </View>
                      </View>
                      <View style={{ minWidth: isCompact ? 124 : 156, flexShrink: 0 }}>
                        <RitualCheckButton
                          compact
                          done={done}
                          color={color}
                          progressLabel={habit.target_per_day > 1 ? `+1 (${count}/${habit.target_per_day})` : 'Check in'}
                          onComplete={() => void handlePopHabit(habit)}
                          onUndo={() => void data.unpopHabit(habit)}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </TactileCard>

          {/* PRIORITY TASKS + SUPERLIST INLINE ADD */}
          <TactileCard variant="raised" style={{ padding: 22, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <KickerLabel color={palette.blue}>PRIORITY TASKS</KickerLabel>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 22, color: palette.ink, marginTop: 2 }}>
                  What moves the needle today
                </Text>
              </View>
              <TactileButton
                label="All Tasks"
                iconRight="arrow-forward"
                tone="surface"
                size="sm"
                onPress={() => onNavigate('todos')}
              />
            </View>

            {/* Instant Inline Superlist Composer */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 16,
                backgroundColor: palette.surfaceSubtle,
                borderWidth: 1.5,
                borderColor: palette.border,
              }}
            >
              <Ionicons name="add-circle" size={22} color={palette.blue} />
              <TextInput
                value={quickTaskText}
                onChangeText={setQuickTaskText}
                onSubmitEditing={() => void handleInlineAddTask()}
                placeholder="Drop a quick task and press Enter..."
                placeholderTextColor={palette.inkMuted}
                style={{
                  flex: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 14,
                  color: palette.ink,
                  paddingVertical: 6,
                }}
              />
              {quickTaskText.trim().length > 0 ? (
                <TactileButton label="Add" tone="blue" size="sm" onPress={() => void handleInlineAddTask()} />
              ) : null}
            </View>

            {activeTodos.length === 0 ? (
              <View style={{ paddingVertical: 14, alignItems: 'center' }}>
                <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: palette.inkMuted }}>
                  Inbox zero! Enjoy the clarity or toss in a new quest above.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {activeTodos.slice(0, 4).map((todo) => {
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
                        gap: 12,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 16,
                        backgroundColor: palette.surfaceSubtle,
                      }}
                    >
                      <Pressable
                        onPress={() => void handleToggleTodo(todo)}
                        style={[
                          {
                            width: 26,
                            height: 26,
                            borderRadius: 9,
                            borderWidth: 2.5,
                            borderColor: pColor,
                            backgroundColor: palette.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                        ]}
                      />
                      <Text
                        style={{
                          flex: 1,
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 15,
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
                        style={[
                          {
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: palette.violetSoft,
                          },
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                        ]}
                      >
                        <Ionicons name="timer" size={13} color={palette.violet} />
                        <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 11, color: palette.violet }}>
                          Focus
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </TactileCard>
        </View>

        {/* RIGHT COLUMN: PIP COMPANION CARD + STUDIO BENTO PORTALS */}
        <View style={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%', gap: 20 }}>
          {/* PIP COMPANION & BRILLIANT STREAK CARD */}
          <TactileCard variant="raised" style={{ padding: 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 82,
                  height: 82,
                  borderRadius: 20,
                  overflow: 'hidden',
                  borderWidth: 1.5,
                  borderColor: palette.borderStrong,
                  backgroundColor: palette.isDark ? '#14182B' : '#F5F0E6',
                }}
              >
                <Image
                  source={palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <KickerLabel color={palette.coral}>COMPANION PIP</KickerLabel>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 99,
                      backgroundColor: palette.voltSoft,
                    }}
                  >
                    <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 10, color: palette.isDark ? palette.volt : '#536800' }}>
                      LV {data.level}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 20, color: palette.ink, marginTop: 2 }}>
                  {data.streakDays}-Day Momentum
                </Text>
                <View style={{ marginTop: 8, gap: 4 }}>
                  <GlossyProgressBar ratio={data.levelProgress} color={palette.amber} height={9} />
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
                    {data.xpTotal % 250} / 250 XP to Level {data.level + 1}
                  </Text>
                </View>
              </View>
            </View>

            {/* Brilliant-style 7-Day Electric Bolt Strip */}
            <TactileCard variant="inset" style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                {last7Days.map((day) => (
                  <View key={day.dateKey} style={{ alignItems: 'center', gap: 6 }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 999,
                        backgroundColor: day.active
                          ? palette.volt
                          : palette.isDark
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(24,22,32,0.06)',
                        borderWidth: day.isToday ? 2 : 0,
                        borderColor: day.isToday ? palette.ink : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name="flash"
                        size={16}
                        color={day.active ? '#161A04' : palette.inkMuted}
                      />
                    </View>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: day.isToday ? '800' : '600',
                        fontSize: 11,
                        color: day.isToday ? palette.ink : palette.inkMuted,
                      }}
                    >
                      {day.label}
                    </Text>
                  </View>
                ))}
              </View>
            </TactileCard>
          </TactileCard>

          {/* 2x2 STUDIO SCENIC WORLD PORTALS */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {studioPortals.map((portal) => (
              <TactileCard
                key={portal.id}
                variant="raised"
                onPress={() => {
                  playSound('tap');
                  onNavigate(portal.id);
                }}
                containerStyle={{ width: isCompact ? '100%' : '47.5%', flexGrow: 1 }}
                style={{ overflow: 'hidden' }}
              >
                <View style={{ width: '100%', height: 92, overflow: 'hidden', backgroundColor: palette.surfaceSubtle }}>
                  <Image source={portal.art} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                </View>

                <View style={{ padding: 14, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text
                      style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 12, color: palette.inkSoft, flex: 1 }}
                      numberOfLines={1}
                    >
                      {portal.title}
                    </Text>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 99,
                        backgroundColor: portal.soft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="arrow-forward" size={12} color={portal.accent} />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 22,
                        color: palette.ink,
                      }}
                    >
                      {portal.metric}
                    </Text>
                    <Text
                      style={{ fontFamily: SANS_FONT, fontWeight: '600', fontSize: 11, color: palette.inkMuted, flexShrink: 1 }}
                      numberOfLines={1}
                    >
                      {portal.detail}
                    </Text>
                  </View>
                </View>
              </TactileCard>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
