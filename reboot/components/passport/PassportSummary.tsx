import React from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTextScale } from '@/core/ui/useTextScale';
import { STUDIO_ART } from '@/reboot/assets';
import { GlossyProgressBar, TactileCard } from '@/reboot/components/TactileKit';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, MONO_FONT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { activeRun, weekdayLetter } from './passportModel';
import { usePassportInk } from './usePassportInk';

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
  const ink = usePassportInk();
  const roomy = width / useTextScale() >= 680;
  const days = data.mosaic28.slice(-7);
  const activeDays = days.filter((day) => day.intensity > 0).length;
  // Only a streak the seven visible days contradict needs explaining.
  const streakTrails = rewardsLoaded && activeRun(days) > data.streakDays;
  const xpLeft = Math.max(0, data.xpForNextLevel - data.xpIntoLevel);

  const week = (
    <View
      accessible
      accessibilityLabel={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'} in the last week`}
      style={{ gap: 7 }}
    >
      <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>Last 7 days</Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {days.map((day) => {
          const active = day.intensity > 0;
          const today = day.dateKey === data.todayKey;
          return (
            <View key={day.dateKey} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? palette.volt : palette.surfaceSubtle,
                  borderWidth: today ? 2.5 : 1,
                  borderColor: today ? palette.ink : palette.border,
                }}
              >
                <Ionicons
                  name={active ? 'flash' : 'remove'}
                  size={15}
                  color={active ? '#171B04' : palette.inkMuted}
                />
              </View>
              <Text
                style={{
                  ...STUDIO_TYPE.label,
                  fontSize: 12,
                  lineHeight: 15,
                  fontWeight: today ? '800' : '600',
                  color: today ? palette.ink : palette.inkMuted,
                }}
              >
                {weekdayLetter(day.dateKey)}
              </Text>
            </View>
          );
        })}
      </View>
      {streakTrails ? (
        <Text style={{ ...STUDIO_TYPE.label, fontWeight: '600', color: palette.inkSoft }}>
          Lit days show what you logged. The streak counts days that earned XP, and restored or
          backdated entries may not.
        </Text>
      ) : null}
    </View>
  );

  return (
    <TactileCard
      style={{
        overflow: 'hidden',
        flexDirection: 'row',
        flexWrap: 'wrap',
        backgroundColor: palette.isDark ? '#1A1E34' : '#FDF8EE',
      }}
    >
      <Image
        source={STUDIO_ART.passportMonument}
        accessibilityIgnoresInvertColors
        aria-hidden
        style={{ width: roomy ? 148 : 96, height: 122 }}
        resizeMode="cover"
      />
      <View
        style={{ flex: 1, minWidth: 0, justifyContent: 'center', padding: roomy ? 18 : 12, gap: 8 }}
      >
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            columnGap: 10,
            rowGap: 4,
          }}
        >
          <Text
            style={{ fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 18, color: ink.today }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontSize: roomy ? 38 : 32,
                letterSpacing: -1.5,
                color: palette.ink,
              }}
            >
              {rewardsLoaded ? data.streakDays : '–'}
            </Text>{' '}
            day streak
          </Text>
          <Text style={{ ...STUDIO_TYPE.label, fontWeight: '600', color: palette.inkSoft }}>
            {rewardsLoaded
              ? `Best ${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`
              : 'Loading rewards'}
          </Text>
        </View>
        <GlossyProgressBar ratio={data.levelProgress} color={palette.amber} height={9} />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: 10,
            rowGap: 4,
          }}
        >
          <Text style={{ ...STUDIO_TYPE.label, fontWeight: '800', color: ink.level }}>
            {rewardsLoaded ? `LEVEL ${data.level} • ${data.xpTotal} XP` : ' '}
          </Text>
          <Text style={{ ...STUDIO_TYPE.label, fontWeight: '600', color: palette.inkSoft }}>
            {rewardsLoaded ? `${xpLeft} XP to level ${data.level + 1}` : ' '}
          </Text>
        </View>
      </View>
      <View
        style={{
          width: roomy ? '36%' : '100%',
          justifyContent: 'center',
          paddingHorizontal: roomy ? 18 : 12,
          paddingVertical: 10,
          borderColor: palette.border,
          borderTopWidth: roomy ? 0 : 1,
          borderLeftWidth: roomy ? 1 : 0,
        }}
      >
        {week}
      </View>
    </TactileCard>
  );
}
