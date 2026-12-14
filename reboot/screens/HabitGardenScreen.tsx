import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { STUDIO_ART } from '@/reboot/assets';
import {
  FilterChip,
  GlossyProgressBar,
  HabitMatrixStrip,
  KickerLabel,
  RitualCheckButton,
  StudioHeader,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { addLocalDays } from '@/lib/time';
import type { Habit, HabitCategory, HabitIcon } from '@/core/db/types';

const SWATCHES = ['#16C364', '#2764FF', '#FF4F38', '#F59E0B', '#7A4BFF', '#EC3E85'];

const ICON_OPTIONS: { id: HabitIcon; ion: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { id: 'wb-sunny', ion: 'sunny', label: 'Sun' },
  { id: 'water-drop', ion: 'water', label: 'Water' },
  { id: 'menu-book', ion: 'book', label: 'Read' },
  { id: 'self-improvement', ion: 'body', label: 'Flow' },
  { id: 'fitness-center', ion: 'barbell', label: 'Move' },
  { id: 'bedtime', ion: 'moon', label: 'Sleep' },
];

function resolveIcon(icon?: string | null): keyof typeof Ionicons.glyphMap {
  const found = ICON_OPTIONS.find((i) => i.id === icon);
  if (found) return found.ion;
  if (icon === 'spa') return 'flower';
  return 'leaf';
}

const STARTER_HABITS: {
  name: string;
  target: number;
  unit: string;
  icon: HabitIcon;
  color: string;
  category: HabitCategory;
}[] = [
  { name: 'Morning Sunlight Walk', target: 1, unit: 'walk', icon: 'wb-sunny', color: '#F59E0B', category: 'morning' },
  { name: 'Hydrate 8 Glasses', target: 8, unit: 'glasses', icon: 'water-drop', color: '#2764FF', category: 'anytime' },
  { name: 'Read 20 Pages', target: 1, unit: 'session', icon: 'menu-book', color: '#7A4BFF', category: 'evening' },
  { name: '10m Mobility Stretch', target: 1, unit: 'flow', icon: 'self-improvement', color: '#16C364', category: 'afternoon' },
];

const CATEGORIES: { id: HabitCategory; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

export function HabitGardenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 840;
  const isCompact = width < 560;

  const [filter, setFilter] = useState<'all' | 'todo' | 'done' | HabitCategory>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailHabit, setDetailHabit] = useState<Habit | null>(null);
  const [waterSpark, setWaterSpark] = useState(false);
  const gardenBounce = useRef(new Animated.Value(1)).current;

  // Creator form
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState(1);
  const [newUnit, setNewUnit] = useState('times');
  const [newColor, setNewColor] = useState(SWATCHES[0]);
  const [newIcon, setNewIcon] = useState<HabitIcon>('wb-sunny');
  const [newCategory, setNewCategory] = useState<HabitCategory>('morning');

  const last21Keys = useMemo(
    () => Array.from({ length: 21 }, (_, i) => addLocalDays(data.todayKey, i - 20)),
    [data.todayKey],
  );

  const completionMap = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const row of data.habitCompletions) {
      if (!map[row.habit_id]) map[row.habit_id] = {};
      map[row.habit_id][row.date_key] = row.count;
    }
    return map;
  }, [data.habitCompletions]);

  const computeStreak = (habit: Habit) => {
    const byDate = completionMap[habit.id] ?? {};
    let streak = 0;
    for (let i = 0; i < 28; i++) {
      const k = addLocalDays(data.todayKey, -i);
      const count = i === 0 ? (data.todayHabitCounts[habit.id] ?? byDate[k] ?? 0) : (byDate[k] ?? 0);
      if (count >= habit.target_per_day) {
        streak++;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }
    return streak;
  };

  const totalHabits = data.habits.length;
  const doneHabits = data.habitsDoneToday;
  const gardenRatio = totalHabits > 0 ? doneHabits / totalHabits : 0;

  const gardenStage =
    totalHabits === 0
      ? { label: 'FRESH SOIL', note: 'Plant your first habit seed to awaken the terrarium.' }
      : gardenRatio >= 1
        ? { label: 'RADIANT CANOPY', note: 'Every single ritual is flourishing in full sunlight today.' }
        : gardenRatio >= 0.5
          ? { label: 'IN FULL BLOOM', note: 'Golden marigolds and jade shoots are thriving from your rhythm.' }
          : gardenRatio > 0
            ? { label: 'SPROUTING', note: 'Morning dew is active — keep nurturing one ritual at a time.' }
            : { label: 'MORNING DEW', note: 'Ready for your first check-in vote of the day.' };

  const filteredHabits = useMemo(() => {
    return data.habits.filter((h) => {
      const done = (data.todayHabitCounts[h.id] ?? 0) >= h.target_per_day;
      if (filter === 'all') return true;
      if (filter === 'todo') return !done;
      if (filter === 'done') return done;
      return h.category === filter;
    });
  }, [data.habits, data.todayHabitCounts, filter]);

  const handleWaterGarden = () => {
    playSound('splash');
    setWaterSpark(true);
    Animated.sequence([
      Animated.spring(gardenBounce, { toValue: 1.05, tension: 280, friction: 10, useNativeDriver: true }),
      Animated.spring(gardenBounce, { toValue: 1, tension: 220, friction: 14, useNativeDriver: true }),
    ]).start();
    setTimeout(() => setWaterSpark(false), 1800);
  };

  const handlePop = async (habit: Habit) => {
    const wasAllDone = totalHabits > 0 && doneHabits >= totalHabits;
    const willBeAllDone =
      !wasAllDone &&
      (data.todayHabitCounts[habit.id] ?? 0) + 1 >= habit.target_per_day &&
      doneHabits + 1 >= totalHabits;

    const res = await data.popHabit(habit);
    handleWaterGarden();

    if (res.justFinished && willBeAllDone) {
      triggerMilestone({
        title: 'Terrarium In Full Bloom!',
        subtitle: `All ${totalHabits} daily habits checked off. You just cast a full set of votes for who you’re becoming.`,
        xp: 80,
        badgeKind: 'bloom',
        accentColor: palette.green,
      });
    } else if (res.justFinished) {
      playSound('combo');
      triggerBurst({
        title: `${habit.name} bloomed!`,
        subtitle: 'Daily target reached — streak growing',
        xp: 25,
        color: habit.color || palette.green,
        celebratePip: true,
      });
    } else {
      playSound('combo');
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    await data.createHabit({
      name: newName.trim(),
      targetPerDay: Math.max(1, newTarget),
      category: newCategory,
      icon: newIcon,
      color: newColor,
      unit: newUnit.trim() || 'times',
    });
    playSound('celebrate');
    triggerBurst({
      title: 'New ritual planted!',
      subtitle: newName.trim(),
      xp: 15,
      color: newColor,
    });
    setNewName('');
    setNewTarget(1);
    setCreateOpen(false);
  };

  return (
    <View style={{ gap: 22 }}>
      <StudioHeader
        kicker="HABIT TERRARIUM"
        kickerColor={palette.green}
        title="Daily Rituals"
        squiggleColor={palette.green}
        subtitle="Every check-in is a quiet vote for the person you’re becoming."
        rightSlot={
          <TactileButton
            label="Plant Habit"
            icon="add"
            tone="green"
            size="md"
            onPress={() => setCreateOpen(true)}
          />
        }
      />

      {/* AVOCATION-INSPIRED LIVING BOTANICAL TERRARIUM STAGE */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          padding: isCompact ? 18 : 26,
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'center',
          gap: 24,
          backgroundColor: palette.isDark ? '#14201A' : '#F8F5EE',
        }}
      >
        <Animated.View
          style={{
            width: isWide ? 290 : '100%',
            height: isWide ? 210 : 195,
            borderRadius: 24,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: palette.borderStrong,
            transform: [{ scale: gardenBounce }],
          }}
        >
          <Image source={STUDIO_ART.gardenTerrarium} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          {waterSpark ? (
            <View
              style={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: 'rgba(22, 195, 100, 0.92)',
              }}
            >
              <Text style={{ fontFamily: SANS_FONT, fontWeight: '800', fontSize: 12, color: '#FFFFFF' }}>
                ✨ Freshly misted!
              </Text>
            </View>
          ) : null}
        </Animated.View>

        <View style={{ flex: 1, width: '100%', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: palette.greenSoft,
              }}
            >
              <Ionicons name="sparkles" size={13} color={palette.green} />
              <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 11, color: palette.green }}>
                {gardenStage.label}
              </Text>
            </View>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 14, color: palette.ink }}>
              {doneHabits} / {totalHabits} nurtured today
            </Text>
          </View>

          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: isCompact ? 24 : 28,
              color: palette.ink,
              letterSpacing: -0.6,
            }}
          >
            {Math.round(gardenRatio * 100)}% of your garden is blooming
          </Text>

          <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: palette.inkSoft, lineHeight: 22 }}>
            {gardenStage.note}
          </Text>

          <GlossyProgressBar ratio={gardenRatio} color={palette.green} height={14} />

          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 2 }}>
            <TactileButton
              label="Mist Terrarium"
              icon="water"
              tone="surface"
              size="sm"
              onPress={handleWaterGarden}
            />
            {totalHabits === 0 ? (
              <TactileButton
                label="Load Starter Pack"
                icon="sparkles"
                tone="green"
                size="sm"
                onPress={async () => {
                  for (const item of STARTER_HABITS) {
                    await data.createHabit({
                      name: item.name,
                      targetPerDay: item.target,
                      category: item.category,
                      icon: item.icon,
                      color: item.color,
                      unit: item.unit,
                    });
                  }
                  playSound('fanfare');
                  triggerBurst({
                    title: '4 starter rituals planted!',
                    subtitle: 'Your habit garden is alive',
                    xp: 30,
                    color: palette.green,
                    celebratePip: true,
                  });
                }}
              />
            ) : null}
          </View>
        </View>
      </TactileCard>

      {/* FILTER PILL ROW */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 2 }}>
        <FilterChip label="All" active={filter === 'all'} accent={palette.green} count={totalHabits} onPress={() => setFilter('all')} />
        <FilterChip label="Remaining" active={filter === 'todo'} accent={palette.coral} count={Math.max(0, totalHabits - doneHabits)} onPress={() => setFilter('todo')} />
        <FilterChip label="Morning" active={filter === 'morning'} accent={palette.amber} onPress={() => setFilter('morning')} />
        <FilterChip label="Afternoon" active={filter === 'afternoon'} accent={palette.blue} onPress={() => setFilter('afternoon')} />
        <FilterChip label="Evening" active={filter === 'evening'} accent={palette.violet} onPress={() => setFilter('evening')} />
        <FilterChip label="Done" active={filter === 'done'} accent={palette.green} count={doneHabits} onPress={() => setFilter('done')} />
      </ScrollView>

      {/* CHECKER-INSPIRED 2-COLUMN TACTILE HABIT CARDS */}
      {filteredHabits.length === 0 ? (
        <TactileCard variant="inset" style={{ padding: 34, alignItems: 'center', gap: 12 }}>
          <Ionicons name="leaf-outline" size={34} color={palette.inkMuted} />
          <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 18, color: palette.ink }}>
            No habits in this view yet
          </Text>
          <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 14, color: palette.inkSoft, textAlign: 'center' }}>
            Switch filters or plant a new ritual to keep your garden thriving.
          </Text>
          <TactileButton label="Plant New Habit" icon="add" tone="green" size="sm" onPress={() => setCreateOpen(true)} />
        </TactileCard>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {filteredHabits.map((habit) => {
            const color = habit.color || palette.green;
            const count = data.todayHabitCounts[habit.id] ?? 0;
            const done = count >= habit.target_per_day;
            const streak = computeStreak(habit);
            const byDate = completionMap[habit.id] ?? {};
            const ratios21 = last21Keys.map((dk, idx) => {
              const c = idx === last21Keys.length - 1 ? count : (byDate[dk] ?? 0);
              return Math.min(1, c / Math.max(1, habit.target_per_day));
            });

            return (
              <TactileCard
                key={habit.id}
                variant="raised"
                accentColor={done ? color : undefined}
                containerStyle={{ width: isWide ? '48.6%' : '100%', flexGrow: 1 }}
                style={{ padding: 20, gap: 16 }}
              >
                {/* Top Header */}
                <Pressable
                  onPress={() => {
                    playSound('tap');
                    setDetailHabit(habit);
                  }}
                  style={[
                    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 16,
                        backgroundColor: done ? color : `${color}20`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name={resolveIcon(habit.icon)}
                        size={22}
                        color={done ? '#FFFFFF' : color}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '800',
                          fontSize: 18,
                          color: palette.ink,
                        }}
                        numberOfLines={1}
                      >
                        {habit.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                        <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 12, color: palette.inkMuted, textTransform: 'capitalize' }}>
                          {habit.category}
                        </Text>
                        <Text style={{ color: palette.inkMuted }}>•</Text>
                        <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color }}>
                          {count}/{habit.target_per_day} {habit.unit ?? 'today'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: streak > 0 ? palette.coralSoft : palette.surfaceSubtle,
                    }}
                  >
                    <Ionicons name="flame" size={13} color={streak > 0 ? palette.coral : palette.inkMuted} />
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: streak > 0 ? palette.coral : palette.inkMuted,
                      }}
                    >
                      {streak}d
                    </Text>
                  </View>
                </Pressable>

                {/* Checker-Inspired 21-Day Tactile Tile Heatmap */}
                <View
                  style={{
                    padding: 12,
                    borderRadius: 16,
                    backgroundColor: palette.surfaceSubtle,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
                      LAST 21 DAYS
                    </Text>
                    <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkSoft }}>
                      {ratios21.filter((r) => r >= 1).length}/21 hit
                    </Text>
                  </View>
                  <HabitMatrixStrip ratios={ratios21} color={color} columns={7} />
                </View>

                {/* Tactile 3D Check-In Button */}
                <RitualCheckButton
                  done={done}
                  color={color}
                  progressLabel={habit.target_per_day > 1 ? `Log +1 (${count}/${habit.target_per_day})` : 'Check In Today'}
                  onComplete={() => void handlePop(habit)}
                  onUndo={count > 0 ? () => void data.unpopHabit(habit) : undefined}
                />
              </TactileCard>
            );
          })}
        </View>
      )}

      {/* CREATE NEW HABIT MODAL */}
      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.modalBackdrop}>
          <TactileCard variant="hero" style={{ width: '100%', maxWidth: 480, padding: 26, gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <KickerLabel color={palette.green}>NEW DAILY RITUAL</KickerLabel>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 24, color: palette.ink }}>
                  Plant a Habit
                </Text>
              </View>
              <Pressable onPress={() => setCreateOpen(false)} style={{ padding: 6 }}>
                <Ionicons name="close" size={24} color={palette.inkSoft} />
              </Pressable>
            </View>

            {/* Quick Template Chips */}
            <View style={{ gap: 8 }}>
              <KickerLabel>QUICK STARTERS</KickerLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {STARTER_HABITS.map((tpl) => (
                  <Pressable
                    key={tpl.name}
                    onPress={() => {
                      playSound('tap');
                      setNewName(tpl.name);
                      setNewTarget(tpl.target);
                      setNewUnit(tpl.unit);
                      setNewColor(tpl.color);
                      setNewIcon(tpl.icon);
                      setNewCategory(tpl.category);
                    }}
                    style={[
                      {
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: palette.border,
                      },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                    ]}
                  >
                    <Text style={{ fontFamily: SANS_FONT, fontWeight: '700', fontSize: 12, color: palette.inkSoft }}>
                      + {tpl.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Name */}
            <View style={{ gap: 6 }}>
              <KickerLabel>HABIT NAME</KickerLabel>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="e.g. Walk 10 minutes after lunch"
                placeholderTextColor={palette.inkMuted}
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 15,
                  color: palette.ink,
                  backgroundColor: palette.surfaceSubtle,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  paddingVertical: 13,
                  borderWidth: 1.5,
                  borderColor: palette.border,
                }}
              />
            </View>

            {/* Daily Target & Category */}
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <KickerLabel>DAILY TARGET</KickerLabel>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: palette.surfaceSubtle,
                    borderRadius: 16,
                    padding: 6,
                    borderWidth: 1.5,
                    borderColor: palette.border,
                  }}
                >
                  <TactileButton
                    icon="remove"
                    tone="surface"
                    size="sm"
                    onPress={() => setNewTarget((v) => Math.max(1, v - 1))}
                  />
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 18, color: palette.ink }}>
                    {newTarget}
                  </Text>
                  <TactileButton
                    icon="add"
                    tone="surface"
                    size="sm"
                    onPress={() => setNewTarget((v) => Math.min(20, v + 1))}
                  />
                </View>
              </View>

              <View style={{ flex: 1, gap: 6 }}>
                <KickerLabel>UNIT LABEL</KickerLabel>
                <TextInput
                  value={newUnit}
                  onChangeText={setNewUnit}
                  placeholder="glasses / min"
                  placeholderTextColor={palette.inkMuted}
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 14,
                    color: palette.ink,
                    backgroundColor: palette.surfaceSubtle,
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 13,
                    borderWidth: 1.5,
                    borderColor: palette.border,
                  }}
                />
              </View>
            </View>

            {/* Time of Day */}
            <View style={{ gap: 6 }}>
              <KickerLabel>RHYTHM</KickerLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CATEGORIES.map((c) => (
                  <FilterChip
                    key={c.id}
                    label={c.label}
                    active={newCategory === c.id}
                    accent={newColor}
                    onPress={() => setNewCategory(c.id)}
                  />
                ))}
              </View>
            </View>

            {/* Color & Icon */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {SWATCHES.map((sw) => (
                  <Pressable
                    key={sw}
                    onPress={() => {
                      playSound('tap');
                      setNewColor(sw);
                    }}
                    style={[
                      {
                        width: 30,
                        height: 30,
                        borderRadius: 99,
                        backgroundColor: sw,
                        borderWidth: newColor === sw ? 3 : 0,
                        borderColor: palette.ink,
                      },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                    ]}
                  />
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {ICON_OPTIONS.map((ic) => (
                  <Pressable
                    key={ic.id}
                    onPress={() => {
                      playSound('tap');
                      setNewIcon(ic.id);
                    }}
                    style={[
                      {
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        backgroundColor: newIcon === ic.id ? newColor : palette.surfaceSubtle,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
                    ]}
                  >
                    <Ionicons name={ic.ion} size={17} color={newIcon === ic.id ? '#FFFFFF' : palette.inkSoft} />
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <TactileButton label="Cancel" tone="surface" size="md" onPress={() => setCreateOpen(false)} />
              <TactileButton
                label="Plant Ritual"
                icon="leaf"
                customColor={newColor}
                size="md"
                disabled={!newName.trim()}
                onPress={() => void handleCreate()}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>

      {/* HABIT DETAIL INSPECTOR MODAL */}
      <Modal visible={!!detailHabit} transparent animationType="fade" onRequestClose={() => setDetailHabit(null)}>
        {detailHabit ? (
          <View style={styles.modalBackdrop}>
            <TactileCard variant="hero" style={{ width: '100%', maxWidth: 440, padding: 26, gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 16,
                      backgroundColor: detailHabit.color || palette.green,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={resolveIcon(detailHabit.icon)} size={24} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 22, color: palette.ink }}>
                      {detailHabit.name}
                    </Text>
                    <Text style={{ fontFamily: SANS_FONT, fontWeight: '600', fontSize: 13, color: palette.inkSoft, textTransform: 'capitalize' }}>
                      {detailHabit.category} • Goal {detailHabit.target_per_day} {detailHabit.unit ?? 'times'}/day
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setDetailHabit(null)} style={{ padding: 6 }}>
                  <Ionicons name="close" size={24} color={palette.inkSoft} />
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TactileCard variant="inset" style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 24, color: palette.coral }}>
                    {computeStreak(detailHabit)}d
                  </Text>
                  <KickerLabel>STREAK</KickerLabel>
                </TactileCard>
                <TactileCard variant="inset" style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 24, color: palette.ink }}>
                    {data.todayHabitCounts[detailHabit.id] ?? 0}/{detailHabit.target_per_day}
                  </Text>
                  <KickerLabel>TODAY</KickerLabel>
                </TactileCard>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
                <TactileButton
                  label="Delete"
                  icon="trash"
                  tone="surface"
                  size="sm"
                  onPress={async () => {
                    const id = detailHabit.id;
                    setDetailHabit(null);
                    await data.removeHabitById(id);
                    playSound('tap');
                  }}
                />
                <TactileButton
                  label="Check In +1"
                  icon="checkmark"
                  customColor={detailHabit.color || palette.green}
                  size="sm"
                  onPress={() => void handlePop(detailHabit)}
                />
              </View>
            </TactileCard>
          </View>
        ) : null}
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
