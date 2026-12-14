import React, { useMemo, useState } from 'react';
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
import type { HabitCategory, HabitIcon } from '@/core/db/types';
import { addLocalDays } from '@/lib/time';
import { WORLD_ART } from '@/reboot/assets';
import {
  ChipPill,
  ClayButton,
  ClayCard,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

const SKY_FILTERS: { id: 'all' | HabitCategory; label: string; emoji: string }[] = [
  { id: 'all', label: 'All Day', emoji: '✨' },
  { id: 'morning', label: 'Morning', emoji: '🌅' },
  { id: 'afternoon', label: 'Afternoon', emoji: '☀️' },
  { id: 'evening', label: 'Evening', emoji: '🌙' },
  { id: 'anytime', label: 'Anytime', emoji: '🫧' },
];

const SWATCHES = ['#00C288', '#FF613C', '#3282F6', '#FFB700', '#8B5CF6', '#FF4582', '#14B8A6', '#F97316'];

const TEMPLATES: {
  name: string;
  target: number;
  category: HabitCategory;
  icon: HabitIcon;
  color: string;
  unit: string;
}[] = [
  { name: 'Hydrate 8 Glasses', target: 8, category: 'anytime', icon: 'water-drop', color: '#3282F6', unit: 'glasses' },
  { name: 'Morning Sunlight', target: 1, category: 'morning', icon: 'wb-sunny', color: '#FFB700', unit: 'walk' },
  { name: 'Deep Reading', target: 1, category: 'evening', icon: 'menu-book', color: '#8B5CF6', unit: 'chapter' },
  { name: 'Mindful Breath', target: 2, category: 'afternoon', icon: 'spa', color: '#00C288', unit: 'resets' },
  { name: 'Mobility Flow', target: 1, category: 'morning', icon: 'self-improvement', color: '#FF613C', unit: 'flow' },
  { name: 'Early Lights Out', target: 1, category: 'evening', icon: 'bedtime', color: '#FF4582', unit: 'night' },
];

export function HabitGardenScreen() {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [filter, setFilter] = useState<'all' | HabitCategory>('all');
  const [creatorOpen, setCreatorOpen] = useState(false);

  const [draftName, setDraftName] = useState('');
  const [draftTarget, setDraftTarget] = useState(1);
  const [draftCategory, setDraftCategory] = useState<HabitCategory>('morning');
  const [draftColor, setDraftColor] = useState(SWATCHES[0]);
  const [draftIcon, setDraftIcon] = useState<HabitIcon>('spa');

  const last7Keys = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addLocalDays(data.todayKey, i - 6)),
    [data.todayKey],
  );

  const completionLookup = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of data.habitCompletions) {
      map[`${row.habit_id}::${row.date_key}`] = row.count;
    }
    return map;
  }, [data.habitCompletions]);

  const filteredHabits = useMemo(
    () => (filter === 'all' ? data.habits : data.habits.filter((h) => h.category === filter)),
    [data.habits, filter],
  );

  const handleCreate = async () => {
    if (!draftName.trim()) return;
    await data.createHabit({
      name: draftName.trim(),
      targetPerDay: draftTarget,
      category: draftCategory,
      icon: draftIcon,
      color: draftColor,
    });
    setDraftName('');
    setDraftTarget(1);
    setCreatorOpen(false);
    triggerBurst({
      title: 'New Seed Planted!',
      subtitle: draftName.trim(),
      xp: 15,
      color: draftColor,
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
        image={WORLD_ART.worldHabits}
        eyebrow="🌿 HABIT GARDEN"
        title="Grow rituals that feel like play."
        subtitle={`${data.habitsDoneToday} of ${data.habits.length} habits fully bloomed today · Tap any capsule to water it!`}
        accentColor={palette.mint}
        footerAction={
          <ClayButton
            label="Plant New Habit"
            icon="add-circle"
            color={palette.mint}
            shadowColor={palette.mintDark}
            onPress={() => setCreatorOpen(true)}
          />
        }
      />

      {/* Sky Filter Row */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {SKY_FILTERS.map((sf) => (
          <ChipPill
            key={sf.id}
            label={sf.label}
            emoji={sf.emoji}
            active={filter === sf.id}
            color={palette.mint}
            onPress={() => setFilter(sf.id)}
          />
        ))}
      </ScrollView>

      {/* Habit Capsules */}
      {filteredHabits.length === 0 ? (
        <ClayCard style={{ padding: 28, alignItems: 'center', gap: 14 }}>
          <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
            Your terrarium is waiting for seeds 🌱
          </Text>
          <Text style={{ fontSize: 14, fontWeight: '700', color: palette.inkMuted, textAlign: 'center' }}>
            Pick a playful starter ritual below or craft your own!
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 6 }}>
            {TEMPLATES.slice(0, 4).map((tpl) => (
              <ClayButton
                key={tpl.name}
                label={tpl.name}
                icon={tpl.icon as keyof typeof MaterialIcons.glyphMap}
                size="sm"
                color={tpl.color}
                shadowColor="rgba(0,0,0,0.22)"
                onPress={async () => {
                  await data.createHabit({
                    name: tpl.name,
                    targetPerDay: tpl.target,
                    category: tpl.category,
                    icon: tpl.icon,
                    color: tpl.color,
                    unit: tpl.unit,
                  });
                  triggerBurst({
                    title: 'Habit Sprouted!',
                    subtitle: tpl.name,
                    xp: 15,
                    color: tpl.color,
                  });
                }}
              />
            ))}
          </View>
        </ClayCard>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {filteredHabits.map((habit) => {
            const todayCount = data.todayHabitCounts[habit.id] ?? 0;
            const pct = Math.min(1, todayCount / Math.max(1, habit.target_per_day));
            const done = todayCount >= habit.target_per_day;
            const hue = habit.color || palette.mint;

            return (
              <ClayCard
                key={habit.id}
                accentColor={done ? hue : undefined}
                tintBg={done ? (palette.isDark ? `${hue}24` : `${hue}14`) : palette.surface}
                style={{
                  width: isWide ? '48.6%' : '100%',
                  flexGrow: 1,
                  padding: 20,
                  gap: 14,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Pressable
                    onPress={async () => {
                      const res = await data.popHabit(habit);
                      triggerBurst({
                        title: res.justFinished ? `${habit.name} Bloomed!` : `+1 ${habit.name}`,
                        subtitle: `${res.nextCount} / ${habit.target_per_day} today`,
                        xp: res.justFinished ? 25 : 10,
                        color: hue,
                        celebratePip: res.justFinished,
                      });
                    }}
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 22,
                      backgroundColor: done ? hue : `${hue}22`,
                      borderWidth: 2,
                      borderColor: `${hue}66`,
                      borderBottomWidth: 5,
                      borderBottomColor: done ? 'rgba(0,0,0,0.25)' : `${hue}55`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MaterialIcons
                      name={(done ? 'check-circle' : habit.icon) as keyof typeof MaterialIcons.glyphMap}
                      size={28}
                      color={done ? '#FFFFFF' : hue}
                    />
                  </Pressable>

                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontSize: 20,
                          fontWeight: '700',
                          color: palette.ink,
                          flexShrink: 1,
                        }}
                        numberOfLines={1}
                      >
                        {habit.name}
                      </Text>
                      {done ? (
                        <View
                          style={{
                            backgroundColor: hue,
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 999,
                          }}
                        >
                          <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }}>BLOOMED</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: palette.inkMuted, marginTop: 2 }}>
                      {todayCount} / {habit.target_per_day} {habit.unit ?? 'today'} · {habit.category}
                    </Text>
                  </View>

                  <Pressable
                    onPress={async () => {
                      playSound('tap');
                      await data.removeHabitById(habit.id);
                    }}
                    style={{ padding: 6, opacity: 0.55 }}
                  >
                    <MaterialIcons name="delete-outline" size={20} color={palette.inkMuted} />
                  </Pressable>
                </View>

                {/* Liquid progress bar */}
                <View
                  style={{
                    height: 12,
                    borderRadius: 999,
                    backgroundColor: palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${Math.round(pct * 100)}%`,
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: hue,
                    }}
                  />
                </View>

                {/* 7-Day Pearl Chain + Tactile Steppers */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {last7Keys.map((dk, idx) => {
                      const c = completionLookup[`${habit.id}::${dk}`] ?? 0;
                      const hit = c >= habit.target_per_day;
                      const partial = c > 0 && !hit;
                      const isToday = idx === 6;
                      return (
                        <View
                          key={dk}
                          style={{
                            width: isToday ? 22 : 16,
                            height: isToday ? 22 : 16,
                            borderRadius: 999,
                            backgroundColor: hit
                              ? hue
                              : partial
                                ? `${hue}77`
                                : palette.isDark
                                  ? 'rgba(255,255,255,0.1)'
                                  : 'rgba(0,0,0,0.08)',
                            borderWidth: isToday ? 2.5 : 0,
                            borderColor: palette.ink,
                          }}
                        />
                      );
                    })}
                    <Text style={{ fontSize: 11, fontWeight: '800', color: palette.inkMuted, marginLeft: 4 }}>
                      7d chain
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable
                      disabled={todayCount <= 0}
                      onPress={async () => {
                        playSound('tap');
                        await data.unpopHabit(habit);
                      }}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 14,
                        backgroundColor: palette.surfaceAlt,
                        borderBottomWidth: 3,
                        borderBottomColor: palette.surfaceBevel,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: todayCount <= 0 ? 0.4 : 1,
                      }}
                    >
                      <MaterialIcons name="remove" size={20} color={palette.ink} />
                    </Pressable>
                    <ClayButton
                      label={done ? '+1 Bonus' : 'Pop +1'}
                      size="sm"
                      color={hue}
                      shadowColor="rgba(0,0,0,0.24)"
                      onPress={async () => {
                        const res = await data.popHabit(habit);
                        triggerBurst({
                          title: res.justFinished ? `${habit.name} Bloomed!` : `+1 ${habit.name}`,
                          subtitle: `${res.nextCount} / ${habit.target_per_day} today`,
                          xp: res.justFinished ? 25 : 10,
                          color: hue,
                          celebratePip: res.justFinished,
                        });
                      }}
                    />
                  </View>
                </View>
              </ClayCard>
            );
          })}
        </View>
      )}

      {/* PLAYFUL HABIT CREATOR MODAL */}
      <Modal visible={creatorOpen} transparent animationType="fade" onRequestClose={() => setCreatorOpen(false)}>
        <Pressable
          onPress={() => setCreatorOpen(false)}
          style={{
            flex: 1,
            backgroundColor: 'rgba(18, 12, 32, 0.58)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 500,
              backgroundColor: palette.surface,
              borderRadius: 32,
              padding: 24,
              borderWidth: 2,
              borderColor: palette.surfaceBorder,
              borderBottomWidth: 7,
              borderBottomColor: palette.surfaceBevel,
              gap: 16,
            }}
          >
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 26, fontWeight: '700', color: palette.ink }}>
              🌱 Plant a New Ritual
            </Text>

            {/* Quick Template Chips */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TEMPLATES.map((t) => (
                <Pressable
                  key={t.name}
                  onPress={() => {
                    playSound('tap');
                    setDraftName(t.name);
                    setDraftTarget(t.target);
                    setDraftCategory(t.category);
                    setDraftColor(t.color);
                    setDraftIcon(t.icon);
                  }}
                  style={{
                    backgroundColor: `${t.color}22`,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: `${t.color}55`,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: palette.ink }}>{t.name}</Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="e.g. Sketch for 15 minutes..."
              placeholderTextColor={palette.inkMuted}
              style={{
                backgroundColor: palette.surfaceAlt,
                borderRadius: 18,
                paddingHorizontal: 16,
                paddingVertical: 14,
                fontSize: 16,
                fontWeight: '700',
                color: palette.ink,
                borderWidth: 2,
                borderColor: palette.surfaceBorder,
              }}
            />

            {/* Target stepper + time */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: palette.inkMuted, textTransform: 'uppercase' }}>
                  Daily Target
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <ClayButton
                    label="−"
                    size="sm"
                    color={palette.surfaceAlt}
                    shadowColor={palette.surfaceBevel}
                    textColor={palette.ink}
                    onPress={() => setDraftTarget((n) => Math.max(1, n - 1))}
                  />
                  <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
                    {draftTarget}×
                  </Text>
                  <ClayButton
                    label="+"
                    size="sm"
                    color={palette.surfaceAlt}
                    shadowColor={palette.surfaceBevel}
                    textColor={palette.ink}
                    onPress={() => setDraftTarget((n) => Math.min(20, n + 1))}
                  />
                </View>
              </View>

              <View style={{ gap: 6, flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: palette.inkMuted, textTransform: 'uppercase' }}>
                  Bubble Color
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {SWATCHES.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => setDraftColor(c)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        backgroundColor: c,
                        borderWidth: draftColor === c ? 3 : 0,
                        borderColor: palette.ink,
                      }}
                    />
                  ))}
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(['morning', 'afternoon', 'evening', 'anytime'] as HabitCategory[]).map((cat) => (
                <ChipPill
                  key={cat}
                  label={cat}
                  active={draftCategory === cat}
                  color={draftColor}
                  onPress={() => setDraftCategory(cat)}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <ClayButton
                label="Cancel"
                color={palette.surfaceAlt}
                shadowColor={palette.surfaceBevel}
                textColor={palette.ink}
                onPress={() => setCreatorOpen(false)}
              />
              <ClayButton
                label="Plant Ritual"
                icon="check"
                color={draftColor}
                shadowColor="rgba(0,0,0,0.25)"
                disabled={!draftName.trim()}
                onPress={() => void handleCreate()}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
