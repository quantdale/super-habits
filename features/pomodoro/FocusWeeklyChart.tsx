import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES, SECTION_HUES } from '@/constants/sectionColors';
import { fonts, radius, spacing } from '@/core/theme/designTokens';
import { timestampToLocalDateKey, toDateKey } from '@/lib/time';
import type { PomodoroSession } from './types';

type Props = {
  sessions: PomodoroSession[];
  todayKey: string;
};

type DayBucket = {
  dateKey: string;
  letter: string;
  fullLabel: string;
  minutes: number;
  isToday: boolean;
};

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const MAX_BAR_HEIGHT = 88;
const MIN_NONZERO_BAR_HEIGHT = 12;

/**
 * Compute Monday–Sunday focus minutes for the current local week from real
 * persisted `pomodoro_sessions` rows (focus sessions only; breaks excluded).
 */
function buildCurrentWeekBuckets(sessions: PomodoroSession[], todayKey: string): DayBucket[] {
  const [yearStr, monthStr, dayStr] = todayKey.split('-');
  const today = new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
  // JS getDay(): Sun=0, Mon=1..Sat=6 -> offset from Monday (0..6)
  const mondayOffset = (today.getDay() + 6) % 7;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);

  const minutesByDate = new Map<string, number>();
  for (const session of sessions) {
    if (session.session_type !== 'focus') continue;
    const key = timestampToLocalDateKey(session.started_at);
    const mins = Math.max(0, Math.round(session.duration_seconds / 60));
    minutesByDate.set(key, (minutesByDate.get(key) ?? 0) + mins);
  }

  const buckets: DayBucket[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateKey = toDateKey(d);
    buckets.push({
      dateKey,
      letter: WEEKDAY_LETTERS[i],
      fullLabel: WEEKDAY_NAMES[i],
      minutes: minutesByDate.get(dateKey) ?? 0,
      isToday: dateKey === todayKey,
    });
  }
  return buckets;
}

/**
 * Momentum Mosaic 7-day focus rhythm bar chart ("This week").
 * Purely derived from real SQLite sessions; zero synthetic/placeholder bars.
 */
export function FocusWeeklyChart({ sessions, todayKey }: Props) {
  const { tokens, resolvedTheme } = useAppTheme();
  const isDark = resolvedTheme === 'dark';

  const buckets = useMemo(() => buildCurrentWeekBuckets(sessions, todayKey), [sessions, todayKey]);
  const maxMinutes = useMemo(() => Math.max(0, ...buckets.map((b) => b.minutes)), [buckets]);
  const totalWeekMinutes = useMemo(() => buckets.reduce((sum, b) => sum + b.minutes, 0), [buckets]);

  const barFill = isDark ? MODULE_TILES.focus.tile : SECTION_HUES.focus.solid;
  const emptyTrackFill = isDark ? 'rgba(222, 208, 250, 0.22)' : 'rgba(94, 67, 166, 0.16)';

  return (
    <View style={styles.container}>
      <View style={styles.barsRow} accessibilityRole="summary">
        {buckets.map((bucket) => {
          const hasActivity = bucket.minutes > 0;
          const height =
            hasActivity && maxMinutes > 0
              ? Math.max(
                  MIN_NONZERO_BAR_HEIGHT,
                  Math.round((bucket.minutes / maxMinutes) * MAX_BAR_HEIGHT),
                )
              : 4;

          return (
            <View
              key={bucket.dateKey}
              style={styles.column}
              accessibilityLabel={`${bucket.fullLabel}: ${bucket.minutes} minutes`}
            >
              <View style={styles.barStage}>
                {hasActivity ? (
                  <Text
                    variant="caption"
                    style={[
                      styles.minuteLabel,
                      { color: bucket.isToday ? tokens.text : tokens.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {bucket.minutes}
                  </Text>
                ) : null}
                <View
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor: hasActivity ? barFill : emptyTrackFill,
                      opacity: hasActivity ? (bucket.isToday ? 1 : 0.86) : 1,
                    },
                  ]}
                />
              </View>
              <Text
                variant="caption"
                style={[
                  styles.dayLabel,
                  {
                    color: bucket.isToday ? tokens.text : tokens.textMuted,
                    fontFamily: bucket.isToday ? fonts.bold : fonts.medium,
                  },
                ]}
              >
                {bucket.letter}
              </Text>
            </View>
          );
        })}
      </View>

      {totalWeekMinutes === 0 ? (
        <Text variant="caption" tone="muted" style={styles.emptyCaption}>
          Complete a focus session to chart your week.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  column: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 8,
  },
  barStage: {
    width: '100%',
    height: MAX_BAR_HEIGHT + 22,
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 5,
  },
  minuteLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
    fontFamily: fonts.medium,
  },
  bar: {
    width: '100%',
    maxWidth: 32,
    borderRadius: radius.sm,
  },
  dayLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  emptyCaption: {
    marginTop: spacing.sm + 2,
    textAlign: 'center',
  },
});
