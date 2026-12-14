import React, { useMemo } from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_ART } from '@/reboot/assets';
import {
  GlossyProgressBar,
  KickerLabel,
  StudioHeader,
  TactileCard,
} from '@/reboot/components/TactileKit';

function weekdayLetter(dateKey: string): string {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()] ?? '';
}

export function TrophyVaultScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const last7 = useMemo(() => {
    return data.mosaic28.slice(-7).map((c) => ({
      dateKey: c.dateKey,
      label: weekdayLetter(c.dateKey),
      active: c.intensity > 0,
      isToday: c.dateKey === data.todayKey,
    }));
  }, [data.mosaic28, data.todayKey]);

  const activeDays28 = useMemo(() => data.mosaic28.filter((c) => c.intensity > 0).length, [data.mosaic28]);

  const dailyQuests = [
    {
      id: 'q-habits',
      title: 'Nurture 3 Daily Habits',
      current: Math.min(3, data.habitsDoneToday),
      target: 3,
      xp: 50,
      color: palette.green,
      icon: 'leaf' as const,
    },
    {
      id: 'q-focus',
      title: 'Bank 25 Minutes of Focus',
      current: Math.min(25, data.focusMinutesToday),
      target: 25,
      xp: 60,
      color: palette.violet,
      icon: 'timer' as const,
    },
    {
      id: 'q-fuel',
      title: 'Log 2 Balanced Meals',
      current: Math.min(2, data.calorieEntries.length),
      target: 2,
      xp: 40,
      color: palette.amber,
      icon: 'restaurant' as const,
    },
  ];

  const relics = [
    {
      id: 'spark',
      title: 'First Spark',
      desc: 'Start your momentum streak',
      unlocked: data.streakDays >= 1 || data.xpTotal > 0,
      art: STUDIO_ART.trophyCrest,
      accent: palette.coral,
    },
    {
      id: 'bloom',
      title: 'Botanical Keeper',
      desc: 'Complete 3+ daily habits',
      unlocked: data.habitsDoneToday >= 3 || data.habitCompletions.length >= 5,
      art: STUDIO_ART.gardenTerrarium,
      accent: palette.green,
    },
    {
      id: 'focus',
      title: 'Chronometer Ace',
      desc: 'Finish a deep focus sprint',
      unlocked: data.pomodoroSessions.length >= 1,
      art: STUDIO_ART.focusChronometer,
      accent: palette.violet,
    },
    {
      id: 'mover',
      title: 'Kinetic Iron',
      desc: 'Complete a gym workout session',
      unlocked: data.workoutLogs.length >= 1,
      art: STUDIO_ART.workoutTotem,
      accent: palette.volt,
    },
    {
      id: 'chef',
      title: 'Culinary Balance',
      desc: 'Track 2+ meals in Nutrition',
      unlocked: data.calorieEntries.length >= 2,
      art: STUDIO_ART.nutritionBento,
      accent: palette.amber,
    },
    {
      id: 'companion',
      title: 'Pip’s Best Friend',
      desc: 'Reach Level 2 (250+ XP)',
      unlocked: data.level >= 2,
      art: STUDIO_ART.companionPip,
      accent: palette.pink,
    },
  ];

  const unlockedCount = relics.filter((r) => r.unlocked).length;

  return (
    <View style={{ gap: 22 }}>
      <StudioHeader
        kicker="ADVENTURE PASSPORT"
        kickerColor={palette.coral}
        title="Streaks & Relics"
        squiggleColor={palette.amber}
        subtitle="Celebrate consistency without guilt — every bright day leaves a permanent mark."
      />

      {/* HERO STREAK SHRINE (BRILLIANT + DUOLINGO CRAFT) */}
      <TactileCard
        variant="hero"
        style={{
          padding: 26,
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'center',
          gap: 26,
          backgroundColor: palette.isDark ? '#1B1726' : '#FFFBF3',
        }}
      >
        <View
          style={{
            width: 158,
            height: 158,
            borderRadius: 999,
            overflow: 'hidden',
            borderWidth: 3,
            borderColor: palette.isDark ? 'rgba(255, 206, 115, 0.6)' : palette.borderStrong,
            backgroundColor: '#FAF8F4',
          }}
        >
          <Image source={STUDIO_ART.trophyCrest} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        </View>

        <View style={{ flex: 1, width: '100%', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 48, color: palette.ink, letterSpacing: -2 }}>
                {data.streakDays}
              </Text>
              <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 22, color: palette.coral }}>
                day streak
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: palette.amberSoft,
              }}
            >
              <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 13, color: palette.amberDeep }}>
                LEVEL {data.level} • {data.xpTotal} XP
              </Text>
            </View>
          </View>

          <GlossyProgressBar ratio={data.levelProgress} color={palette.amber} height={13} />

          {/* Brilliant 7-Day Volt Bolts */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 4 }}>
            {last7.map((d) => (
              <View key={d.dateKey} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    backgroundColor: d.active ? palette.volt : palette.surfaceSubtle,
                    borderWidth: d.isToday ? 2.5 : 1,
                    borderColor: d.isToday ? palette.ink : palette.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="flash" size={18} color={d.active ? '#171B04' : palette.inkMuted} />
                </View>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: d.isToday ? '800' : '600',
                    fontSize: 12,
                    color: d.isToday ? palette.ink : palette.inkMuted,
                  }}
                >
                  {d.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </TactileCard>

      {/* TWO-COLUMN: DAILY QUESTS + 28-DAY ACTIVITY MOSAIC */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 20 }}>
        {/* DAILY QUESTS */}
        <TactileCard variant="raised" style={{ flex: 1.15, padding: 22, gap: 14 }}>
          <View>
            <KickerLabel color={palette.coral}>DAILY BONUS QUESTS</KickerLabel>
            <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 21, color: palette.ink, marginTop: 2 }}>
              Today’s Bonus Quests
            </Text>
          </View>

          <View style={{ gap: 12 }}>
            {dailyQuests.map((q) => {
              const ratio = Math.min(1, q.current / q.target);
              const done = q.current >= q.target;
              return (
                <View
                  key={q.id}
                  style={{
                    padding: 14,
                    borderRadius: 18,
                    backgroundColor: done ? `${q.color}16` : palette.surfaceSubtle,
                    borderWidth: 1.5,
                    borderColor: done ? `${q.color}48` : 'transparent',
                    gap: 9,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 11,
                          backgroundColor: q.color,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name={done ? 'checkmark' : q.icon} size={17} color="#FFFFFF" />
                      </View>
                      <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 15, color: palette.ink }}>
                        {q.title}
                      </Text>
                    </View>
                    <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: q.color }}>
                      +{q.xp} XP
                    </Text>
                  </View>
                  <GlossyProgressBar ratio={ratio} color={q.color} height={10} />
                  <Text style={{ fontFamily: MONO_FONT, fontWeight: '700', fontSize: 11, color: palette.inkMuted }}>
                    {q.current} / {q.target} {done ? '• Claimed!' : 'in progress'}
                  </Text>
                </View>
              );
            })}
          </View>
        </TactileCard>

        {/* 28-DAY ACTIVITY MOSAIC */}
        <TactileCard variant="raised" style={{ flex: 1, padding: 22, gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <KickerLabel color={palette.green}>28-DAY CONSISTENCY</KickerLabel>
              <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 21, color: palette.ink, marginTop: 2 }}>
                Living Rhythm Map
              </Text>
            </View>
            <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 14, color: palette.green }}>
              {activeDays28}/28 days
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {data.mosaic28.map((cell) => {
              const isToday = cell.dateKey === data.todayKey;
              const bg =
                cell.intensity === 0
                  ? palette.surfaceSubtle
                  : cell.intensity === 1
                    ? `${palette.green}45`
                    : cell.intensity === 2
                      ? `${palette.green}80`
                      : cell.intensity === 3
                        ? palette.green
                        : palette.coral;

              return (
                <View
                  key={cell.dateKey}
                  style={{
                    width: '12.4%',
                    aspectRatio: 1,
                    borderRadius: 10,
                    backgroundColor: bg,
                    borderWidth: isToday ? 2.5 : 0,
                    borderColor: isToday ? palette.ink : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '700',
                      fontSize: 10,
                      color: cell.intensity >= 3 ? '#FFFFFF' : palette.inkMuted,
                    }}
                  >
                    {cell.dateKey.slice(-2)}
                  </Text>
                </View>
              );
            })}
          </View>

          <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 13, color: palette.inkMuted }}>
            Brighter emerald & coral tiles celebrate high-momentum days across habits, focus, and workouts.
          </Text>
        </TactileCard>
      </View>

      {/* COLLECTIBLE 3D STUDIO RELICS VAULT */}
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <KickerLabel color={palette.inkSoft}>COLLECTIBLE 3D RELICS ({unlockedCount}/{relics.length} UNLOCKED)</KickerLabel>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {relics.map((relic) => (
            <TactileCard
              key={relic.id}
              variant="raised"
              accentColor={relic.unlocked ? relic.accent : undefined}
              containerStyle={{ width: isWide ? '31.5%' : '47.5%', flexGrow: 1 }}
              style={{ padding: 16, alignItems: 'center', gap: 12, opacity: relic.unlocked ? 1 : 0.56 }}
            >
              <View
                style={{
                  width: 86,
                  height: 86,
                  borderRadius: 22,
                  overflow: 'hidden',
                  borderWidth: 2,
                  borderColor: relic.unlocked ? relic.accent : palette.border,
                }}
              >
                <Image source={relic.art} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              </View>
              <View style={{ alignItems: 'center', gap: 3 }}>
                <Text style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 16, color: palette.ink, textAlign: 'center' }}>
                  {relic.title}
                </Text>
                <Text style={{ fontFamily: SANS_FONT, fontSize: 12, color: palette.inkSoft, textAlign: 'center' }}>
                  {relic.desc}
                </Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor: relic.unlocked ? `${relic.accent}22` : palette.surfaceSubtle,
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    color: relic.unlocked ? (relic.accent === palette.volt && !palette.isDark ? '#546A00' : relic.accent) : palette.inkMuted,
                  }}
                >
                  {relic.unlocked ? 'UNLOCKED' : 'LOCKED'}
                </Text>
              </View>
            </TactileCard>
          ))}
        </View>
      </View>
    </View>
  );
}
