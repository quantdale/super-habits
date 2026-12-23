import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import type { GamificationSnapshot, QuestMetric } from '@/features/gamification/gamification.types';
import { GlossyProgressBar, TactileCard } from '@/reboot/components/TactileKit';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, MONO_FONT, STUDIO_TYPE, pickOnFillInk, useWorldTheme } from '@/reboot/theme';
import { CollectionHeading } from './CollectionCards';
import {
  describeActivity,
  formatMonthDay,
  mosaicRamp,
  weekdayLetter,
  weeksOf,
} from './passportModel';
import { usePassportInk } from './usePassportInk';

type QuestRow = {
  id: string;
  metric: QuestMetric;
  title: string;
  current: number;
  target: number;
  xp?: number;
  /** The reward is already in the XP ledger. */
  paid?: boolean;
};

const QUEST_ICONS: Partial<
  Record<QuestMetric, 'leaf' | 'checkmark-circle' | 'timer' | 'barbell' | 'restaurant'>
> = {
  habit_checkins: 'leaf',
  todos_completed: 'checkmark-circle',
  plan_committed: 'checkmark-circle',
  focus_sessions: 'timer',
  focus_minutes: 'timer',
  workouts: 'barbell',
  meals_logged: 'restaurant',
};

function MosaicMap() {
  const { palette } = useWorldTheme();
  const { mosaic28, todayKey } = useRebootData();
  const weeks = weeksOf(mosaic28);
  const active = mosaic28.filter((day) => day.intensity > 0).length;
  const fills = mosaicRamp(palette);

  return (
    <TactileCard style={{ padding: 16, gap: 12 }}>
      <CollectionHeading title="Momentum Mosaic" note={`Active on ${active} of the last 28 days`} />
      <View style={{ gap: 6 }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: 6 }}>
          {weeks[0]?.map((day) => (
            <Text
              key={day.dateKey}
              style={{
                ...STUDIO_TYPE.label,
                fontSize: 12,
                flex: 1,
                textAlign: 'center',
                color: palette.inkMuted,
              }}
            >
              {weekdayLetter(day.dateKey)}
            </Text>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week[0].dateKey} style={{ flexDirection: 'row', gap: 6 }}>
            {week.map((day) => {
              const today = day.dateKey === todayKey;
              return (
                <View
                  key={day.dateKey}
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={`${formatMonthDay(day.dateKey)}${today ? ', today' : ''}: ${describeActivity(day.intensity)}`}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: fills[day.intensity],
                    borderWidth: today ? 2.5 : 1,
                    borderStyle: day.intensity === 0 && !today ? 'dashed' : 'solid',
                    borderColor: today ? palette.ink : palette.borderStrong,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '700',
                      fontSize: 12,
                      color:
                        day.intensity === 0
                          ? palette.inkMuted
                          : pickOnFillInk(fills[day.intensity]),
                    }}
                  >
                    {Number(day.dateKey.slice(-2))}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
        <Text style={{ ...STUDIO_TYPE.label, fontSize: 12, color: palette.inkMuted }}>
          No activity
        </Text>
        {fills.map((backgroundColor, index) => (
          <View
            key={index}
            aria-hidden
            style={{
              width: 16,
              height: 16,
              borderRadius: 5,
              backgroundColor,
              borderWidth: 1,
              borderStyle: index === 0 ? 'dashed' : 'solid',
              borderColor: palette.borderStrong,
            }}
          />
        ))}
        <Text style={{ ...STUDIO_TYPE.label, fontSize: 12, color: palette.inkMuted }}>
          Very busy
        </Text>
      </View>
      <Text style={{ ...STUDIO_TYPE.label, fontWeight: '600', color: palette.inkSoft }}>
        This shows how much you logged, not how much of a day’s list you finished.
      </Text>
    </TactileCard>
  );
}

function QuestList({ quests, bonus }: { quests: readonly QuestRow[]; bonus: boolean }) {
  const { palette } = useWorldTheme();
  const ink = usePassportInk();
  const tight = useTightText();
  const colorOf = (metric: QuestMetric) => {
    if (metric === 'habit_checkins') return palette.green;
    if (metric === 'todos_completed' || metric === 'plan_committed') return palette.blue;
    if (metric === 'focus_sessions' || metric === 'focus_minutes') return palette.violet;
    return metric === 'meals_logged' ? palette.amber : palette.coral;
  };

  return (
    <TactileCard style={{ padding: 16, gap: 4 }}>
      <CollectionHeading title={bonus ? 'Today’s bonus quests' : 'Today’s milestones'} />
      {quests.map((quest, index) => {
        const done = quest.current >= quest.target;
        const color = colorOf(quest.metric);
        return (
          <View
            key={quest.id}
            style={{
              flexDirection: 'row',
              gap: 12,
              paddingVertical: 12,
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: palette.border,
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: color,
              }}
            >
              <Ionicons
                name={done ? 'checkmark' : (QUEST_ICONS[quest.metric] ?? 'flash')}
                size={17}
                color={pickOnFillInk(color)}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
              <View style={{ flexDirection: tight ? 'column' : 'row', gap: tight ? 0 : 8 }}>
                <Text
                  style={{
                    flex: tight ? undefined : 1,
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 15,
                    color: palette.ink,
                  }}
                >
                  {quest.title}
                </Text>
                {quest.xp === undefined ? null : (
                  <Text style={{ ...STUDIO_TYPE.label, fontWeight: '800', color: ink.level }}>
                    +{quest.xp} XP
                  </Text>
                )}
              </View>
              <GlossyProgressBar ratio={quest.current / quest.target} color={color} height={8} />
              <Text style={{ ...STUDIO_TYPE.label, fontWeight: '600', color: palette.inkSoft }}>
                {quest.current} of {quest.target}
                {done ? (quest.paid ? ', reward claimed' : ', done') : ''}
              </Text>
            </View>
          </View>
        );
      })}
    </TactileCard>
  );
}

export function RhythmHistory({ snapshot }: { snapshot: GamificationSnapshot | null }) {
  const { width } = useWindowDimensions();
  const wide = width / useTextScale() >= 860;
  const data = useRebootData();
  const bonus = (snapshot?.quests.length ?? 0) > 0;
  const quests: QuestRow[] = bonus
    ? (snapshot?.quests ?? []).map((quest) => ({
        id: quest.id,
        metric: quest.metric,
        title: quest.title,
        current: Math.min(quest.target, quest.progress),
        target: quest.target,
        xp: quest.xpReward,
        paid: quest.paid,
      }))
    : [
        {
          id: 'habits',
          metric: 'habit_checkins',
          title: 'Complete 3 due habits',
          current: Math.min(3, data.habitsDoneToday),
          target: 3,
        },
        {
          id: 'focus',
          metric: 'focus_minutes',
          title: 'Focus for 25 minutes',
          current: Math.min(25, data.focusMinutesToday),
          target: 25,
        },
        {
          id: 'meals',
          metric: 'meals_logged',
          title: 'Log 2 meals',
          current: Math.min(2, data.calorieEntries.length),
          target: 2,
        },
      ];

  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
      <View style={wide ? { flex: 1 } : null}>
        <MosaicMap />
      </View>
      <View style={wide ? { flex: 1 } : null}>
        <QuestList quests={quests} bonus={bonus} />
      </View>
    </View>
  );
}
