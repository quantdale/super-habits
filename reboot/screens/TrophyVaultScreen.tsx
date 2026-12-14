import React from 'react';
import { Image, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { WORLD_ART } from '@/reboot/assets';
import {
  ClayCard,
  SectionHeader,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

function rankForLevel(level: number): string {
  if (level >= 10) return 'Cosmic Legend';
  if (level >= 6) return 'Sunbeam Architect';
  if (level >= 3) return 'Radiant Trailblazer';
  return 'Joyful Sprout';
}

export function TrophyVaultScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const collectibles = [
    {
      id: 'flame',
      title: 'Eternal Ember',
      desc: 'Build a multi-day momentum streak',
      art: WORLD_ART.badgeStreak,
      unlocked: data.streakDays >= 2,
      progress: `${data.streakDays}/2 days`,
      color: palette.coral,
    },
    {
      id: 'zen',
      title: 'Starlight Weaver',
      desc: 'Bank focused minutes in the Observatory',
      art: WORLD_ART.badgeZen,
      unlocked: data.pomodoroSessions.length >= 1,
      progress: `${data.pomodoroSessions.length}/1 orbits`,
      color: palette.violet,
    },
    {
      id: 'spark',
      title: 'Kinetic Champion',
      desc: 'Complete a session or 3+ habits',
      art: WORLD_ART.badgeSpark,
      unlocked: data.workoutLogs.length >= 1 || data.habitsDoneToday >= 2,
      progress: `${data.workoutLogs.length} workouts · ${data.habitsDoneToday} habits`,
      color: palette.mint,
    },
    {
      id: 'pip',
      title: 'Pip’s Best Friend',
      desc: 'Reach 100+ total Stardust XP',
      art: WORLD_ART.pipCelebrating,
      unlocked: data.xpTotal >= 100,
      progress: `${data.xpTotal}/100 XP`,
      color: palette.gold,
    },
  ];

  const mosaicColor = (intensity: number) => {
    if (intensity === 0) return palette.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    if (intensity === 1) return `${palette.mint}55`;
    if (intensity === 2) return `${palette.mint}99`;
    if (intensity === 3) return palette.mint;
    return palette.coral;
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
        image={WORLD_ART.worldTrophy}
        eyebrow="🏆 TROPHY VAULT"
        title="Celebrate every sparkle of progress."
        subtitle={`Level ${data.level} ${rankForLevel(data.level)} · ${data.xpTotal} Stardust XP · 🔥 ${data.streakDays}-day streak`}
        accentColor={palette.pink}
      />

      {/* PIP EVOLUTION BANNER */}
      <ClayCard
        accentColor={palette.gold}
        style={{
          padding: 22,
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <Image
          source={data.xpTotal >= 100 ? WORLD_ART.pipCelebrating : WORLD_ART.mascotPip}
          style={{
            width: 112,
            height: 112,
            borderRadius: 34,
            borderWidth: 3,
            borderColor: palette.gold,
          }}
        />
        <View style={{ flex: 1, gap: 8, width: '100%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: DISPLAY_FONT, fontSize: 26, fontWeight: '700', color: palette.ink }}>
              Level {data.level} · {rankForLevel(data.level)}
            </Text>
            <View
              style={{
                backgroundColor: palette.gold,
                paddingHorizontal: 12,
                paddingVertical: 5,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                {data.xpTotal} XP
              </Text>
            </View>
          </View>
          <View
            style={{
              height: 16,
              borderRadius: 999,
              backgroundColor: palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${Math.max(6, Math.round(data.levelProgress * 100))}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: palette.gold,
              }}
            />
          </View>
          <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
            {250 - (data.xpTotal % 250)} XP until Level {data.level + 1} evolution!
          </Text>
        </View>
      </ClayCard>

      {/* 3D COLLECTIBLE CLAY MEDALLIONS */}
      <View>
        <SectionHeader
          title="Collectible Clay Medallions"
          subtitle="Handcrafted 3D keepsakes earned through real consistency"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {collectibles.map((badge) => (
            <ClayCard
              key={badge.id}
              accentColor={badge.unlocked ? badge.color : undefined}
              style={{
                width: isWide ? '23.4%' : '47.5%',
                minWidth: 160,
                flexGrow: 1,
                padding: 18,
                alignItems: 'center',
                gap: 10,
                opacity: badge.unlocked ? 1 : 0.72,
              }}
            >
              <Image
                source={badge.art}
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 28,
                  borderWidth: 3,
                  borderColor: badge.unlocked ? badge.color : palette.surfaceBorder,
                }}
              />
              <View
                style={{
                  backgroundColor: badge.unlocked ? badge.color : palette.surfaceAlt,
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '900',
                    color: badge.unlocked ? '#FFFFFF' : palette.inkMuted,
                  }}
                >
                  {badge.unlocked ? 'UNLOCKED ✦' : badge.progress}
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: 18,
                  fontWeight: '700',
                  color: palette.ink,
                  textAlign: 'center',
                }}
              >
                {badge.title}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: palette.inkMuted,
                  textAlign: 'center',
                }}
              >
                {badge.desc}
              </Text>
            </ClayCard>
          ))}
        </View>
      </View>

      {/* 28-DAY TACTILE CONSISTENCY MOSAIC */}
      <ClayCard style={{ padding: 22, gap: 14 }}>
        <SectionHeader
          title="28-Day Momentum Mosaic"
          subtitle="Every glowing tile marks habits, orbits & workouts logged in your world"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.mosaic28.map((cell) => (
            <View
              key={cell.dateKey}
              style={{
                width: isWide ? 36 : 30,
                height: isWide ? 36 : 30,
                borderRadius: 12,
                backgroundColor: mosaicColor(cell.intensity),
                borderBottomWidth: cell.intensity > 0 ? 3 : 0,
                borderBottomColor: 'rgba(0,0,0,0.18)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '900',
                  color: cell.intensity >= 3 ? '#FFFFFF' : palette.inkMuted,
                }}
              >
                {cell.dateKey.slice(-2)}
              </Text>
            </View>
          ))}
        </View>
      </ClayCard>
    </ScrollView>
  );
}
