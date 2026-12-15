import React, { useMemo, useState } from 'react';
import { Image, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_ART } from '@/reboot/assets';
import { GlossyProgressBar, KickerLabel, TactileCard } from '@/reboot/components/TactileKit';
import { useGamification } from '@/features/gamification/gamificationContext';
import type { QuestMetric } from '@/features/gamification/gamification.types';

function weekdayLetter(dateKey: string): string {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()] ?? '';
}

export function TrophyVaultScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { snapshot } = useGamification();
  const { playSound } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const [vaultTab, setVaultTab] = useState<'rhythm' | 'relics'>('rhythm');

  const last7 = useMemo(() => {
    return data.mosaic28.slice(-7).map((c) => ({
      dateKey: c.dateKey,
      label: weekdayLetter(c.dateKey),
      active: c.intensity > 0,
      isToday: c.dateKey === data.todayKey,
    }));
  }, [data.mosaic28, data.todayKey]);

  const activeDays28 = useMemo(
    () => data.mosaic28.filter((c) => c.intensity > 0).length,
    [data.mosaic28],
  );

  const completedHabitDaysInWindow = useMemo(() => {
    const targetById = new Map(data.habits.map((h) => [h.id, h.target_per_day]));
    return data.habitCompletions.filter((row) => {
      const target = targetById.get(row.habit_id);
      return target != null && row.count >= target;
    }).length;
  }, [data.habits, data.habitCompletions]);

  const focusSessionCountInWindow = useMemo(
    () => data.pomodoroSessions.filter((s) => s.session_type === 'focus').length,
    [data.pomodoroSessions],
  );

  const unlockedBadgeFamilies = useMemo(() => {
    const families = new Set<string>();
    for (const badge of snapshot?.badges ?? []) {
      if (badge.unlocked) families.add(badge.family);
    }
    return families;
  }, [snapshot?.badges]);

  const questVisual = (
    metric: QuestMetric,
  ): {
    color: string;
    icon: 'leaf' | 'checkmark-circle' | 'timer' | 'barbell' | 'restaurant' | 'flash';
  } => {
    switch (metric) {
      case 'habit_checkins':
        return { color: palette.green, icon: 'leaf' };
      case 'todos_completed':
      case 'plan_committed':
        return { color: palette.blue, icon: 'checkmark-circle' };
      case 'focus_sessions':
      case 'focus_minutes':
        return { color: palette.violet, icon: 'timer' };
      case 'workouts':
        return { color: palette.coral, icon: 'barbell' };
      case 'meals_logged':
        return { color: palette.amber, icon: 'restaurant' };
      case 'xp_earned':
      default:
        return { color: palette.coral, icon: 'flash' };
    }
  };

  const hasLedgerQuests = (snapshot?.quests?.length ?? 0) > 0;
  const dailyQuests = hasLedgerQuests
    ? (snapshot?.quests ?? []).map((q) => {
        const visual = questVisual(q.metric);
        return {
          id: q.id,
          title: q.title,
          current: Math.min(q.target, q.progress),
          target: q.target,
          xp: q.xpReward,
          statusLabel: q.paid ? 'Claimed!' : q.complete ? 'Completed' : 'in progress',
          color: visual.color,
          icon: visual.icon,
        };
      })
    : [
        {
          id: 'm-habits',
          title: 'Complete 3 Due Habits',
          current: Math.min(3, data.habitsDoneToday),
          target: 3,
          xp: null as number | null,
          statusLabel: data.habitsDoneToday >= 3 ? 'Goal met' : 'in progress',
          color: palette.green,
          icon: 'leaf' as const,
        },
        {
          id: 'm-focus',
          title: 'Bank 25 Minutes of Focus',
          current: Math.min(25, data.focusMinutesToday),
          target: 25,
          xp: null as number | null,
          statusLabel: data.focusMinutesToday >= 25 ? 'Goal met' : 'in progress',
          color: palette.violet,
          icon: 'timer' as const,
        },
        {
          id: 'm-fuel',
          title: 'Log 2 Meals',
          current: Math.min(2, data.calorieEntries.length),
          target: 2,
          xp: null as number | null,
          statusLabel: data.calorieEntries.length >= 2 ? 'Goal met' : 'in progress',
          color: palette.amber,
          icon: 'restaurant' as const,
        },
      ];

  const relics = [
    {
      id: 'spark',
      title: 'First Spark',
      desc: 'Start your momentum streak',
      unlocked: data.streakDays >= 1 || data.xpTotal > 0 || unlockedBadgeFamilies.has('streak'),
      art: STUDIO_ART.passportMonument,
      accent: palette.coral,
    },
    {
      id: 'bloom',
      title: 'Botanical Keeper',
      desc: 'Complete 3+ habit targets',
      unlocked:
        data.habitsDoneToday >= 3 ||
        completedHabitDaysInWindow >= 3 ||
        unlockedBadgeFamilies.has('habits'),
      art: STUDIO_ART.habitsGrove,
      accent: palette.green,
    },
    {
      id: 'focus',
      title: 'Observatory Ace',
      desc: 'Finish a deep focus sprint',
      unlocked: focusSessionCountInWindow >= 1 || unlockedBadgeFamilies.has('focus'),
      art: STUDIO_ART.focusObservatory,
      accent: palette.violet,
    },
    {
      id: 'mover',
      title: 'Summit Climber',
      desc: 'Complete a gym workout session',
      unlocked: data.workoutLogs.length >= 1 || unlockedBadgeFamilies.has('workouts'),
      art: STUDIO_ART.workoutSummit,
      accent: palette.volt,
    },
    {
      id: 'chef',
      title: 'Orchard Harvest',
      desc: 'Track 2+ meals in Nutrition',
      unlocked: data.calorieEntries.length >= 2 || unlockedBadgeFamilies.has('nutrition'),
      art: STUDIO_ART.nutritionOrchard,
      accent: palette.amber,
    },
    {
      id: 'companion',
      title: 'Pip’s Best Friend',
      desc: 'Reach Level 2',
      unlocked: data.level >= 2 || unlockedBadgeFamilies.has('level'),
      art: palette.isDark ? STUDIO_ART.companionPipNight : STUDIO_ART.companionPip,
      accent: palette.pink,
    },
  ];

  const unlockedCount = relics.filter((r) => r.unlocked).length;

  return (
    <View style={{ gap: 22 }}>
      <View>
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontWeight: '800',
            fontSize: 30,
            letterSpacing: -0.8,
            color: palette.ink,
          }}
        >
          Passport & Streaks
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
          Celebrate consistency without guilt — every bright day leaves a mark.
        </Text>
      </View>

      {/* HERO STREAK MONUMENT STAGE */}
      <TactileCard
        variant="hero"
        style={{
          overflow: 'hidden',
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'stretch',
          backgroundColor: palette.isDark ? '#1A1E34' : '#FDF8EE',
        }}
      >
        <View
          style={{
            width: isWide ? 240 : '100%',
            minHeight: isWide ? 220 : 200,
            overflow: 'hidden',
            backgroundColor: '#F5EFE5',
          }}
        >
          <Image
            source={STUDIO_ART.passportMonument}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>

        <View style={{ flex: 1, width: '100%', padding: 26, justifyContent: 'center', gap: 14 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 48,
                  color: palette.ink,
                  letterSpacing: -2,
                }}
              >
                {data.streakDays}
              </Text>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 22,
                  color: palette.coral,
                }}
              >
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
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 13,
                  color: palette.amberDeep,
                }}
              >
                LEVEL {data.level} • {data.xpTotal} XP
              </Text>
            </View>
          </View>

          <GlossyProgressBar ratio={data.levelProgress} color={palette.amber} height={13} />

          {/* Brilliant 7-Day Volt Bolts */}
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 4 }}
          >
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
                  <Ionicons
                    name="flash"
                    size={18}
                    color={d.active ? '#171B04' : palette.inkMuted}
                  />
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

      {/* CLEAN PROGRESSIVE DISCLOSURE TABS: QUESTS & RHYTHM | RELICS VAULT */}
      <View
        accessibilityRole="tablist"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
      >
        {(
          [
            { id: 'rhythm', label: 'Quests & 28-Day Map', icon: 'calendar-outline' },
            {
              id: 'relics',
              label: `Relics Vault (${unlockedCount}/${relics.length})`,
              icon: 'trophy-outline',
            },
          ] as const
        ).map((tab) => {
          const active = vaultTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => {
                playSound('tick');
                setVaultTab(tab.id);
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
              <Ionicons name={tab.icon} size={15} color={active ? '#FFFFFF' : palette.inkSoft} />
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

      {vaultTab === 'rhythm' ? (
        /* TWO-COLUMN: DAILY QUESTS + 28-DAY ACTIVITY MOSAIC */
        <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 20 }}>
          {/* DAILY QUESTS */}
          <TactileCard variant="raised" style={{ flex: 1.15, padding: 22, gap: 14 }}>
            <View>
              <KickerLabel color={palette.coral}>
                {hasLedgerQuests ? 'DAILY BONUS QUESTS' : 'DAILY MILESTONES'}
              </KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 21,
                  color: palette.ink,
                  marginTop: 2,
                }}
              >
                {hasLedgerQuests ? 'Today’s Bonus Quests' : 'Today’s Daily Milestones'}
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
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                      >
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
                        <Text
                          style={{
                            fontFamily: DISPLAY_FONT,
                            fontWeight: '800',
                            fontSize: 15,
                            color: palette.ink,
                          }}
                        >
                          {q.title}
                        </Text>
                      </View>
                      {q.xp != null ? (
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color: q.color,
                          }}
                        >
                          +{q.xp} XP
                        </Text>
                      ) : null}
                    </View>
                    <GlossyProgressBar ratio={ratio} color={q.color} height={10} />
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 11,
                        color: palette.inkMuted,
                      }}
                    >
                      {q.current} / {q.target} • {q.statusLabel}
                    </Text>
                  </View>
                );
              })}
            </View>
          </TactileCard>

          {/* 28-DAY ACTIVITY MOSAIC */}
          <TactileCard variant="raised" style={{ flex: 1, padding: 22, gap: 14 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <KickerLabel color={palette.green}>28-DAY CONSISTENCY</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 21,
                    color: palette.ink,
                    marginTop: 2,
                  }}
                >
                  Living Rhythm Map
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 14,
                  color: palette.green,
                }}
              >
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

            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: 'italic',
                fontSize: 13,
                color: palette.inkMuted,
              }}
            >
              Brighter emerald & coral tiles celebrate high-momentum days across habits, tasks,
              focus, workouts, and nutrition.
            </Text>
          </TactileCard>
        </View>
      ) : (
        /* SANCTUARY MONUMENTS & COLLECTIBLE POSTCARDS */
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {relics.map((relic) => (
              <TactileCard
                key={relic.id}
                variant="raised"
                accentColor={relic.unlocked ? relic.accent : undefined}
                containerStyle={{ width: isWide ? '31.5%' : '47.5%', flexGrow: 1 }}
                style={{ overflow: 'hidden', opacity: relic.unlocked ? 1 : 0.6 }}
              >
                <View
                  style={{
                    width: '100%',
                    height: 124,
                    overflow: 'hidden',
                    backgroundColor: palette.surfaceSubtle,
                  }}
                >
                  <Image
                    source={relic.art}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                </View>
                <View style={{ padding: 15, alignItems: 'center', gap: 8 }}>
                  <View style={{ alignItems: 'center', gap: 3 }}>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 16,
                        color: palette.ink,
                        textAlign: 'center',
                      }}
                    >
                      {relic.title}
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontSize: 12,
                        color: palette.inkSoft,
                        textAlign: 'center',
                      }}
                    >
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
                        color: relic.unlocked
                          ? relic.accent === palette.volt && !palette.isDark
                            ? '#546A00'
                            : relic.accent
                          : palette.inkMuted,
                      }}
                    >
                      {relic.unlocked ? 'UNLOCKED' : 'LOCKED'}
                    </Text>
                  </View>
                </View>
              </TactileCard>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
