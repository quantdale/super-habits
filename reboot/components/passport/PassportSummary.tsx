import React from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { STUDIO_ART } from '@/reboot/assets';
import { ProgressBar } from '@/reboot/components/TactileKit';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_RADIUS, STUDIO_TYPE, bigNumber, useWorldTheme } from '@/reboot/theme';
import { activeRun, weekdayLetter } from './passportModel';

/** Streak, level and the last seven days. Collection counts live on the tabs below. */
export function PassportSummary({
  bestStreak,
  rewardsLoaded,
}: {
  bestStreak: number;
  /** Until the first reward read, zero is not a fact. */
  rewardsLoaded: boolean;
}) {
  const { palette } = useWorldTheme();
  const { width } = useWindowDimensions();
  const data = useRebootData();
  const roomy = width / useTextScale() >= 680;
  const days = data.mosaic28.slice(-7);
  const activeDays = days.filter((day) => day.intensity > 0).length;
  // Only a streak the seven visible days contradict needs explaining.
  const streakTrails = rewardsLoaded && activeRun(days) > data.streakDays;
  const xpLeft = Math.max(0, data.xpForNextLevel - data.xpIntoLevel);

  // The monument keeps its own desert light by day, and the night block dims it.
  const sky = palette.isDark ? palette.lilac : '#ECE5D2';
  const clear = palette.isDark ? 'rgba(44,39,80,0)' : 'rgba(236,229,210,0)';
  const ink = palette.isDark ? palette.lilacInk : '#33260E';
  const soft = palette.isDark ? palette.lilacSoft : '#5F4E2C';
  const tight = useTightText();
  const artSize = roomy ? 340 : tight ? 210 : 250;

  return (
    <View
      style={{
        flexDirection: roomy ? 'row' : 'column',
        alignItems: 'stretch',
        gap: roomy ? 24 : 16,
      }}
    >
      <View
        style={{
          flex: roomy ? 1.45 : undefined,
          minHeight: roomy ? 260 : 212,
          // Large text gets a strip of its own above the monument.
          paddingBottom: tight ? 190 : 0,
          borderRadius: STUDIO_RADIUS.block,
          overflow: 'hidden',
          backgroundColor: sky,
        }}
      >
        <View
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <View
            style={{
              position: 'absolute',
              right: roomy ? 20 : tight ? 20 : -26,
              bottom: roomy ? -36 : -22,
              width: artSize,
              height: artSize,
            }}
          >
            <Image
              source={STUDIO_ART.passportMonument}
              accessibilityIgnoresInvertColors
              resizeMode="cover"
              style={{ width: '100%', height: '100%', opacity: palette.isDark ? 0.72 : 1 }}
            />
            <LinearGradient
              colors={[sky, clear]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ position: 'absolute', left: -1, top: 0, bottom: 0, width: '20%' }}
            />
            <LinearGradient
              colors={[clear, sky]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ position: 'absolute', right: -1, top: 0, bottom: 0, width: '16%' }}
            />
            <LinearGradient
              colors={[sky, clear]}
              style={{ position: 'absolute', left: 0, right: 0, top: -1, height: '12%' }}
            />
          </View>
        </View>

        <View style={{ flexGrow: 1, justifyContent: 'space-between', padding: 20, gap: 14 }}>
          <View>
            <Text style={[bigNumber(roomy ? 72 : 60), { color: ink }]}>
              {rewardsLoaded ? data.streakDays : '–'}
            </Text>
            <Text style={{ ...STUDIO_TYPE.name, color: ink }}>day streak</Text>
            <Text style={{ ...STUDIO_TYPE.label, color: soft }}>
              {rewardsLoaded
                ? `Best ${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`
                : 'Loading rewards'}
            </Text>
          </View>
          <View style={{ width: '40%', minWidth: 136, gap: 6 }}>
            <Text style={{ ...STUDIO_TYPE.name, color: ink }}>
              {rewardsLoaded ? `Level ${data.level}` : ' '}
            </Text>
            <ProgressBar
              ratio={data.levelProgress}
              color={ink}
              trackColor={palette.isDark ? 'rgba(244,240,255,0.22)' : 'rgba(51,38,14,0.16)'}
            />
            <Text style={{ ...STUDIO_TYPE.label, color: soft }}>
              {rewardsLoaded ? `${xpLeft} XP to level ${data.level + 1}` : ' '}
            </Text>
          </View>
        </View>
      </View>

      <View
        accessible
        accessibilityLabel={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'} in the last week`}
        style={{ flex: roomy ? 1 : undefined, justifyContent: 'center', gap: 12 }}
      >
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            columnGap: 10,
          }}
        >
          <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>Last 7 days</Text>
          <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
            {rewardsLoaded ? `${data.xpTotal.toLocaleString()} XP in all` : ' '}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
          {days.map((day) => {
            const active = day.intensity > 0;
            const today = day.dateKey === data.todayKey;
            return (
              <View
                key={day.dateKey}
                style={{ flex: 1, maxWidth: 40, alignItems: 'center', gap: 6 }}
              >
                <View
                  style={{
                    width: '100%',
                    maxWidth: 36,
                    aspectRatio: 1,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? palette.plant : palette.surfaceSubtle,
                  }}
                >
                  {active ? <Ionicons name="checkmark" size={18} color={palette.plantInk} /> : null}
                </View>
                <Text
                  style={{
                    ...STUDIO_TYPE.label,
                    fontWeight: today ? '700' : '500',
                    textDecorationLine: today ? 'underline' : 'none',
                    color: today ? palette.ink : palette.inkSoft,
                  }}
                >
                  {weekdayLetter(day.dateKey)}
                </Text>
              </View>
            );
          })}
        </View>
        {streakTrails ? (
          <Text style={{ ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft }}>
            Checked days show what you logged. The streak counts days that earned XP, and restored
            or backdated entries may not.
          </Text>
        ) : null}
      </View>
    </View>
  );
}
