import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { WORLD_ART } from '@/reboot/assets';
import { SKY_MOOD_META, SKY_MOOD_ORDER, type SkyMood } from '@/reboot/components/AmbientSkyCanvas';
import { ClayButton, ClayCard, RingGauge, SectionHeader } from '@/reboot/components/ClayPrimitives';
import { FloatingIslandMap } from '@/reboot/components/FloatingIslandMap';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';
import type { RebootTab } from '@/reboot/types';
import type { Todo } from '@/core/db/types';

const PIP_CHEERS = [
  'Pip is buzzing with sunlight! Tap a bubble to bloom.',
  'Tiny steps stack into giant islands. You’ve got this!',
  'Ooh! Pop one habit right now for a burst of stardust!',
  'Your sanctuary feels extra cozy today. Ready to flow?',
  'High five! Pip saved a golden leaf just for you.',
];

function greetingForHour(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Sunny afternoon';
  return 'Cozy evening';
}

export function SanctuaryHome({
  onNavigate,
  onOpenSpark,
  onOpenPassport,
  skyMood,
  onChangeSkyMood,
  onFocusTodo,
}: {
  onNavigate: (tab: RebootTab) => void;
  onOpenSpark: () => void;
  onOpenPassport: () => void;
  skyMood: SkyMood;
  onChangeSkyMood: (mood: SkyMood) => void;
  onFocusTodo: (todo: Todo) => void;
}) {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const [heroMode, setHeroMode] = useState<'sanctuary' | 'map'>('sanctuary');
  const [pipCheerIdx, setPipCheerIdx] = useState(0);
  const [pipExcited, setPipExcited] = useState(false);
  const pipBounce = useRef(new Animated.Value(1)).current;
  const pipFloat = useRef(new Animated.Value(0)).current;
  const pipTilt = useRef(new Animated.Value(0)).current;
  const heartPop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pipFloat, {
          toValue: -4,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pipFloat, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pipFloat]);

  const handlePetPip = () => {
    setPipExcited(true);
    setPipCheerIdx((i) => (i + 1) % PIP_CHEERS.length);
    playSound('pop');
    heartPop.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(pipBounce, { toValue: 1.16, tension: 260, friction: 6, useNativeDriver: true }),
        Animated.spring(pipBounce, { toValue: 1, tension: 180, friction: 8, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(pipTilt, { toValue: -1, duration: 85, useNativeDriver: true }),
        Animated.timing(pipTilt, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.timing(pipTilt, { toValue: 0, duration: 95, useNativeDriver: true }),
      ]),
      Animated.timing(heartPop, {
        toValue: 1,
        duration: 850,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
    setTimeout(() => setPipExcited(false), 1800);
  };

  const pipMood = useMemo(() => {
    if (pipExcited) return { label: '💖 Giggling!', color: palette.pink };
    if (data.isEmptyWorkspace) return { label: '🫧 Sleepy Sprout', color: palette.sky };
    if (data.energyScore >= 75 || (data.habits.length > 0 && data.habitsDoneToday === data.habits.length)) {
      return { label: '🌟 Radiant Superstar', color: palette.gold };
    }
    if (data.energyScore >= 40) return { label: '✨ Flowing Friend', color: palette.mint };
    return { label: '🌱 Curious Explorer', color: palette.coral };
  }, [pipExcited, data.isEmptyWorkspace, data.energyScore, data.habits.length, data.habitsDoneToday, palette]);

  const pipRotate = pipTilt.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-7deg', '0deg', '7deg'],
  });
  const heartTranslateY = heartPop.interpolate({
    inputRange: [0, 1],
    outputRange: [6, -26],
  });
  const heartOpacity = heartPop.interpolate({
    inputRange: [0, 0.2, 0.75, 1],
    outputRange: [0, 1, 1, 0],
  });

  const pendingTodos = useMemo(
    () => data.todos.filter((t) => t.completed === 0).slice(0, 4),
    [data.todos],
  );

  const pipLine = useMemo(() => {
    if (data.isEmptyWorkspace) {
      return 'Your floating island is fresh! Sprout a starter day in 1 tap or plant your first habit.';
    }
    if (data.energyScore >= 80) {
      return 'WHOA!! Your sanctuary is glowing at peak radiance! Pip is wearing celebration shades!';
    }
    if (data.habits.length > 0 && data.habitsDoneToday === data.habits.length) {
      return 'Every single habit bloomed today! Pip is doing backflips!';
    }
    return PIP_CHEERS[pipCheerIdx];
  }, [data.isEmptyWorkspace, data.energyScore, data.habits.length, data.habitsDoneToday, pipCheerIdx]);

  const showCelebratingPip = pipExcited || data.energyScore >= 75;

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
        gap: 22,
      }}
    >
      {/* HERO VIEW SWITCHER + SKY MOOD PILL BAR */}
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: isWide ? 'center' : 'stretch',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        {/* Sanctuary View vs Island Map Toggle */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: palette.surface,
            padding: 5,
            borderRadius: 22,
            borderWidth: 2,
            borderColor: palette.surfaceBorder,
            borderBottomWidth: 4,
            borderBottomColor: palette.surfaceBevel,
            alignSelf: isWide ? 'flex-start' : 'flex-start',
          }}
        >
          {(
            [
              { id: 'sanctuary', label: 'Sanctuary View', emoji: '🏡', color: palette.coral },
              { id: 'map', label: 'Island Map', emoji: '🏝️', color: palette.mint },
            ] as const
          ).map((opt) => {
            const active = heroMode === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  if (heroMode !== opt.id) {
                    playSound('pop');
                    setHeroMode(opt.id);
                  }
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 16,
                  backgroundColor: active ? opt.color : 'transparent',
                }}
              >
                <Text style={{ fontSize: 14 }}>{opt.emoji}</Text>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: active ? '#FFFFFF' : palette.inkSoft,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Sky Mood Pill Switcher + Passport Trigger */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          {SKY_MOOD_ORDER.map((moodId) => {
            const meta = SKY_MOOD_META[moodId];
            const active = skyMood === moodId;
            const hue = meta.accent(palette);
            return (
              <Pressable
                key={moodId}
                onPress={() => {
                  playSound('pop');
                  onChangeSkyMood(moodId);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: active ? hue : palette.surface,
                  borderWidth: 2,
                  borderColor: active ? hue : palette.surfaceBorder,
                  borderBottomWidth: active ? 4 : 3,
                  borderBottomColor: active ? 'rgba(0,0,0,0.22)' : palette.surfaceBevel,
                }}
              >
                <Text style={{ fontSize: 13 }}>{meta.emoji}</Text>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '900',
                    color: active ? (moodId === 'sunny' ? '#1F1830' : '#FFFFFF') : palette.inkSoft,
                  }}
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            onPress={onOpenPassport}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: palette.goldSoft,
              borderWidth: 2,
              borderColor: palette.gold,
              borderBottomWidth: 3,
              borderBottomColor: palette.goldDark,
            }}
          >
            <Text style={{ fontSize: 13 }}>🛂</Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '900',
                color: palette.isDark ? '#FFFFFF' : palette.ink,
              }}
            >
              Stamp Book
            </Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* CINEMATIC LIVING SANCTUARY HERO OR INTERACTIVE ISLAND MAP */}
      {heroMode === 'map' ? (
        <FloatingIslandMap onNavigate={onNavigate} onOpenSpark={onOpenSpark} />
      ) : (
      <View
        style={{
          borderRadius: 36,
          overflow: 'hidden',
          borderWidth: 2,
          borderColor: palette.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.92)',
          borderBottomWidth: 7,
          borderBottomColor: palette.isDark ? 'rgba(0,0,0,0.6)' : palette.surfaceBevel,
          shadowColor: palette.shadowColor,
          shadowOffset: { width: 0, height: 16 },
          shadowOpacity: palette.isDark ? 0.45 : 0.2,
          shadowRadius: 28,
          elevation: 10,
          minHeight: isWide ? 310 : 340,
        }}
      >
        <Image
          source={WORLD_ART.heroSanctuary}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        />
        <LinearGradient
          colors={
            palette.isDark
              ? ['rgba(16, 12, 34, 0.88)', 'rgba(16, 12, 34, 0.52)', 'rgba(16, 12, 34, 0.22)']
              : ['rgba(26, 19, 44, 0.72)', 'rgba(26, 19, 44, 0.32)', 'rgba(26, 19, 44, 0.08)']
          }
          start={{ x: 0, y: 0.4 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />

        <View
          style={{
            flex: 1,
            padding: isWide ? 30 : 20,
            flexDirection: isWide ? 'row' : 'column',
            alignItems: isWide ? 'flex-end' : 'stretch',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          {/* Left: Greeting + Interactive Pip Speech Bubble */}
          <View style={{ flex: 1, gap: 14, justifyContent: 'space-between' }}>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <View
                  style={{
                    backgroundColor: palette.coral,
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '900', letterSpacing: 1 }}>
                    ✦ LIVING SANCTUARY
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>
                    🔥 {data.streakDays} day streak · Lv.{data.level}
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: isWide ? 42 : 32,
                  lineHeight: isWide ? 46 : 36,
                  fontWeight: '700',
                  color: '#FFFFFF',
                  textShadowColor: 'rgba(0,0,0,0.3)',
                  textShadowOffset: { width: 0, height: 3 },
                  textShadowRadius: 10,
                }}
              >
                {greetingForHour()},{'\n'}let’s make today glow.
              </Text>
            </View>

            {/* Interactive Pip Companion Pod */}
            <Pressable
              onPress={handlePetPip}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                backgroundColor: palette.isDark
                  ? 'rgba(30, 24, 56, 0.88)'
                  : 'rgba(255, 251, 244, 0.92)',
                padding: 12,
                paddingRight: 18,
                borderRadius: 26,
                borderWidth: 2,
                borderColor: 'rgba(255,255,255,0.75)',
                maxWidth: 500,
              }}
            >
              <View style={{ position: 'relative' }}>
                <Animated.View
                  style={{
                    transform: [
                      { translateY: pipFloat },
                      { scale: pipBounce },
                      { rotate: pipRotate },
                    ],
                  }}
                >
                  <Image
                    source={showCelebratingPip ? WORLD_ART.pipCelebrating : WORLD_ART.mascotPip}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 22,
                      borderWidth: 2.5,
                      borderColor: pipMood.color,
                    }}
                  />
                </Animated.View>
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    opacity: heartOpacity,
                    transform: [{ translateY: heartTranslateY }],
                  }}
                >
                  <Text style={{ fontSize: 18 }}>💖</Text>
                </Animated.View>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: palette.coral,
                      textTransform: 'uppercase',
                      letterSpacing: 0.8,
                    }}
                  >
                    Pip · Tap to high-five!
                  </Text>
                  <View
                    style={{
                      backgroundColor: `${pipMood.color}24`,
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '900', color: pipMood.color }}>
                      {pipMood.label}
                    </Text>
                  </View>
                </View>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '800',
                    color: palette.ink,
                    lineHeight: 19,
                    marginTop: 3,
                  }}
                >
                  {pipLine}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Right: Glowing Day Energy Medallion */}
          <View
            style={{
              backgroundColor: palette.isDark
                ? 'rgba(27, 21, 51, 0.9)'
                : 'rgba(255, 252, 246, 0.93)',
              borderRadius: 30,
              padding: 18,
              alignItems: 'center',
              gap: 10,
              borderWidth: 2,
              borderColor: 'rgba(255,255,255,0.8)',
              minWidth: isWide ? 210 : undefined,
              flexDirection: isWide ? 'column' : 'row',
              justifyContent: 'space-between',
            }}
          >
            <RingGauge
              progress={data.energyScore / 100}
              size={isWide ? 114 : 88}
              strokeWidth={12}
              color={data.energyScore >= 75 ? palette.mint : palette.coral}
              centerTop={`${data.energyScore}%`}
              centerBottom="Energy"
            />
            <View style={{ alignItems: isWide ? 'center' : 'flex-start', gap: 8, flex: isWide ? 0 : 1 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: 16,
                  fontWeight: '700',
                  color: palette.ink,
                }}
              >
                {data.habitsDoneToday}/{data.habits.length || 0} Habits · {data.focusMinutesToday}m Focus
              </Text>
              <ClayButton
                label="Quick Spark"
                icon="bolt"
                size="sm"
                color={palette.coral}
                shadowColor={palette.coralDark}
                onPress={onOpenSpark}
              />
            </View>
          </View>
        </View>
      </View>
      )}

      {/* ONE-CLICK VIBRANT PLAYGROUND SEEDER WHEN FRESH */}
      {data.isEmptyWorkspace ? (
        <ClayCard
          accentColor={palette.gold}
          tintBg={palette.goldSoft}
          style={{
            padding: 22,
            flexDirection: isWide ? 'row' : 'column',
            alignItems: isWide ? 'center' : 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: '700', color: palette.ink }}>
              ✨ Want to see your world burst to life?
            </Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: palette.inkSoft, lineHeight: 20 }}>
              Load a playful local starter day — habits, quests, tasty meals, workout routines, and a focus orbit — stored safely in your local SQLite playground.
            </Text>
          </View>
          <ClayButton
            label={data.seeding ? 'Sprouting World…' : 'Sprout Vibrant Playground'}
            icon="auto-awesome"
            size="lg"
            color={palette.mint}
            shadowColor={palette.mintDark}
            disabled={data.seeding}
            onPress={async () => {
              await data.seedPlaygroundData();
              triggerBurst({
                title: 'Welcome to Your Living World!',
                subtitle: 'Habits, quests, workouts & meals sprouted!',
                xp: 100,
                color: palette.mint,
                celebratePip: true,
              });
            }}
          />
        </ClayCard>
      ) : null}

      {/* HABIT BUBBLE POPPERS — INSTANT TACTILE DOPAMINE */}
      <View>
        <SectionHeader
          title="Pop Today’s Habit Bubbles"
          subtitle="Tap any glossy orb to fill it with momentum & watch Pip celebrate"
          action={
            <Pressable onPress={() => onNavigate('habits')}>
              <Text style={{ color: palette.coral, fontWeight: '900', fontSize: 14 }}>
                Open Garden →
              </Text>
            </Pressable>
          }
        />

        {data.habits.length === 0 ? (
          <ClayCard style={{ padding: 24, alignItems: 'center', gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: palette.inkSoft }}>
              No habits planted yet — open Habit Garden or tap + Spark!
            </Text>
            <ClayButton
              label="Plant First Habit"
              icon="spa"
              color={palette.mint}
              shadowColor={palette.mintDark}
              onPress={() => onNavigate('habits')}
            />
          </ClayCard>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {data.habits.slice(0, 6).map((habit) => {
              const count = data.todayHabitCounts[habit.id] ?? 0;
              const pct = Math.min(1, count / Math.max(1, habit.target_per_day));
              const done = count >= habit.target_per_day;
              const hue = habit.color || palette.mint;

              return (
                <ClayCard
                  key={habit.id}
                  accentColor={done ? hue : undefined}
                  tintBg={done ? (palette.isDark ? `${hue}2A` : `${hue}18`) : palette.surface}
                  onPress={async () => {
                    const res = await data.popHabit(habit);
                    triggerBurst({
                      title: res.justFinished ? `${habit.name} Bloomed!` : `+1 ${habit.name}`,
                      subtitle: `${res.nextCount} / ${habit.target_per_day} today`,
                      xp: 15,
                      color: hue,
                      celebratePip: res.justFinished,
                    });
                  }}
                  containerStyle={{
                    width: isWide ? '31.8%' : '47.5%',
                    minWidth: isWide ? 180 : 140,
                    flexGrow: 1,
                  }}
                  style={{
                    padding: 16,
                    gap: 12,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 18,
                        backgroundColor: done ? hue : `${hue}24`,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderBottomWidth: 3,
                        borderBottomColor: done ? 'rgba(0,0,0,0.2)' : `${hue}44`,
                      }}
                    >
                      <MaterialIcons
                        name={(done ? 'check' : habit.icon) as keyof typeof MaterialIcons.glyphMap}
                        size={24}
                        color={done ? '#FFFFFF' : hue}
                      />
                    </View>
                    <View
                      style={{
                        backgroundColor: done ? hue : palette.surfaceAlt,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '900',
                          color: done ? '#FFFFFF' : palette.inkSoft,
                        }}
                      >
                        {count}/{habit.target_per_day}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontSize: 17,
                      lineHeight: 21,
                      fontWeight: '700',
                      color: palette.ink,
                    }}
                    numberOfLines={2}
                  >
                    {habit.name}
                  </Text>

                  {/* Liquid Fill Bar */}
                  <View
                    style={{
                      height: 10,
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
                </ClayCard>
              );
            })}
          </View>
        )}
      </View>

      {/* ASYMMETRIC LIVING WORLD BENTO: QUESTS + 4 REALM PORTALS */}
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          gap: 18,
          alignItems: 'stretch',
        }}
      >
        {/* Left: Active Quests Strip */}
        <ClayCard style={{ flex: 1.25, padding: 20, gap: 12 }}>
          <SectionHeader
            title="Quest Tickets"
            subtitle="Stamp done or launch straight into Focus Orbit"
            action={
              <Pressable onPress={() => onNavigate('todos')}>
                <Text style={{ color: palette.sky, fontWeight: '900', fontSize: 13 }}>All →</Text>
              </Pressable>
            }
          />
          {pendingTodos.length === 0 ? (
            <View style={{ paddingVertical: 20, alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: palette.inkMuted }}>
                All quests stamped! Desk is crystal clear ✨
              </Text>
              <ClayButton
                label="Add a Quest"
                icon="add-task"
                size="sm"
                color={palette.sky}
                shadowColor={palette.skyDark}
                onPress={() => onNavigate('todos')}
              />
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {pendingTodos.map((todo) => {
                const stampColor =
                  todo.priority === 'urgent'
                    ? palette.coral
                    : todo.priority === 'low'
                      ? palette.mint
                      : palette.sky;
                return (
                  <View
                    key={todo.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 12,
                      borderRadius: 20,
                      backgroundColor: palette.surfaceAlt,
                      borderLeftWidth: 5,
                      borderLeftColor: stampColor,
                    }}
                  >
                    <Pressable
                      onPress={async () => {
                        const done = await data.flipTodo(todo);
                        if (done) {
                          triggerBurst({
                            title: 'Quest Stamped!',
                            subtitle: todo.title,
                            xp: 20,
                            color: stampColor,
                          });
                        }
                      }}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 10,
                        borderWidth: 2.5,
                        borderColor: stampColor,
                        backgroundColor: palette.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <MaterialIcons name="check" size={16} color={`${stampColor}55`} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{ fontSize: 15, fontWeight: '800', color: palette.ink }}
                        numberOfLines={1}
                      >
                        {todo.title}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: stampColor, textTransform: 'uppercase' }}>
                        {todo.priority === 'urgent' ? '🔥 Urgent' : todo.priority === 'low' ? '🌿 Chill' : '⚡ Focus'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        playSound('tap');
                        onFocusTodo(todo);
                      }}
                      style={{
                        backgroundColor: palette.violetSoft,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <MaterialIcons name="rocket-launch" size={15} color={palette.violet} />
                      <Text style={{ fontSize: 11, fontWeight: '900', color: palette.violet }}>
                        Orbit
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </ClayCard>

        {/* Right: 2x2 Illustrated World Portals */}
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {[
            {
              tab: 'focus' as RebootTab,
              title: 'Observatory',
              stat: `${data.focusMinutesToday}m today`,
              color: palette.violet,
              art: WORLD_ART.worldFocus,
            },
            {
              tab: 'workout' as RebootTab,
              title: 'Energy Arena',
              stat: `${data.workoutsThisWeek} this week`,
              color: palette.coral,
              art: WORLD_ART.worldWorkout,
            },
            {
              tab: 'nutrition' as RebootTab,
              title: 'Flavor Kitchen',
              stat: `${data.caloriesToday} kcal`,
              color: palette.gold,
              art: WORLD_ART.worldNutrition,
            },
            {
              tab: 'vault' as RebootTab,
              title: 'Trophy Vault',
              stat: `${data.xpTotal} XP · Lv.${data.level}`,
              color: palette.pink,
              art: WORLD_ART.worldTrophy,
            },
          ].map((portal) => (
            <Pressable
              key={portal.tab}
              onPress={() => {
                playSound('tap');
                onNavigate(portal.tab);
              }}
              style={{
                width: '47.5%',
                flexGrow: 1,
                minHeight: 144,
                borderRadius: 28,
                overflow: 'hidden',
                borderWidth: 2,
                borderColor: palette.surfaceBorder,
                borderBottomWidth: 5,
                borderBottomColor: palette.surfaceBevel,
              }}
            >
              <Image
                source={portal.art}
                resizeMode="cover"
                style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
              />
              <LinearGradient
                colors={['rgba(18,14,32,0.08)', 'rgba(18,14,32,0.78)']}
                style={StyleSheet.absoluteFill}
              />
              <View style={{ flex: 1, justifyContent: 'flex-end', padding: 14 }}>
                <View
                  style={{
                    alignSelf: 'flex-start',
                    backgroundColor: portal.color,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    borderRadius: 999,
                    marginBottom: 4,
                  }}
                >
                  <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }}>
                    {portal.stat}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontSize: 19,
                    fontWeight: '700',
                    color: '#FFFFFF',
                  }}
                >
                  {portal.title}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
