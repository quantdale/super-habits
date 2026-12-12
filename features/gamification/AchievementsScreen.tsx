import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { MODULE_TILES, REWARD_COLORS, REWARD_HUES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { fonts, radius, spacing } from '@/core/theme/designTokens';
import { MomentumMedal } from '@/core/ui/artwork';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { FlameIcon } from '@/core/ui/illustrations/icons';
import { HeroPanel, MetricTrio, TwoColumnGrid } from '@/core/ui/layout';
import { ProgressBar } from '@/core/ui/ProgressBar';
import { SkeletonBlock } from '@/core/ui/SkeletonBlock';
import { Text } from '@/core/ui/Text';
import { WeekStrip } from './WeekStrip';
import { useGamification } from './gamificationContext';
import type { DayFacts } from './gamification.types';

type ModuleSummaryRow = {
  id: string;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  tile: string;
  ink: string;
  detail: string;
  value: string;
  active: boolean;
};

function buildTodayModuleRows(facts: DayFacts): ModuleSummaryRow[] {
  return [
    {
      id: 'todos',
      label: 'To Do',
      icon: 'checklist',
      tile: MODULE_TILES.todos.tile,
      ink: MODULE_TILES.todos.ink,
      detail:
        facts.todosCompleted > 0
          ? `${facts.todosCompleted} task${facts.todosCompleted === 1 ? '' : 's'} completed`
          : 'No tasks completed yet',
      value: `${facts.todosCompleted}`,
      active: facts.todosCompleted > 0,
    },
    {
      id: 'habits',
      label: 'Habits',
      icon: 'autorenew',
      tile: MODULE_TILES.habits.tile,
      ink: MODULE_TILES.habits.ink,
      detail:
        facts.habitCheckins > 0
          ? `${facts.habitCheckins} check-in${facts.habitCheckins === 1 ? '' : 's'} logged`
          : 'No check-ins yet',
      value: `${facts.habitCheckins}`,
      active: facts.habitCheckins > 0,
    },
    {
      id: 'focus',
      label: 'Focus',
      icon: 'timer',
      tile: MODULE_TILES.focus.tile,
      ink: MODULE_TILES.focus.ink,
      detail:
        facts.focusMinutes > 0 || facts.focusSessions > 0
          ? `${facts.focusMinutes} min · ${facts.focusSessions} session${facts.focusSessions === 1 ? '' : 's'}`
          : 'No focus sessions yet',
      value: facts.focusMinutes > 0 ? `${facts.focusMinutes}m` : `${facts.focusSessions}`,
      active: facts.focusMinutes > 0 || facts.focusSessions > 0,
    },
    {
      id: 'workout',
      label: 'Workout',
      icon: 'fitness-center',
      tile: MODULE_TILES.workout.tile,
      ink: MODULE_TILES.workout.ink,
      detail:
        facts.workouts > 0
          ? `${facts.workouts} session${facts.workouts === 1 ? '' : 's'} finished`
          : 'No workouts logged yet',
      value: `${facts.workouts}`,
      active: facts.workouts > 0,
    },
    {
      id: 'nutrition',
      label: 'Nutrition',
      icon: 'restaurant',
      tile: MODULE_TILES.nutrition.tile,
      ink: MODULE_TILES.nutrition.ink,
      detail:
        facts.mealsLogged > 0
          ? `${facts.mealsLogged} meal${facts.mealsLogged === 1 ? '' : 's'} logged`
          : 'No meals logged yet',
      value: `${facts.mealsLogged}`,
      active: facts.mealsLogged > 0,
    },
  ];
}

/**
 * Momentum Mosaic progress page (hosted inside `WorkspacePage` in `app/index.tsx`).
 * Displays real level/XP progress, streak totals, 7-day consistency strip, and
 * today's real per-module activity counts — without retired daily quests,
 * 36-tier badge grids, streak freezes, or Momentum Garden.
 */
export function AchievementsScreen() {
  const { snapshot, isLoading } = useGamification();
  const { tokens } = useAppTheme();
  const { width } = useWindowDimensions();
  const isCompact = width < 650;

  if (isLoading && !snapshot) {
    return (
      <View style={styles.skeletonStack}>
        <SkeletonBlock height={156} radius={radius.lg} />
        <SkeletonBlock height={76} radius={radius.md} />
        <SkeletonBlock height={132} radius={radius.md} />
      </View>
    );
  }

  if (!snapshot) {
    return (
      <EmptyStateCard
        accentColor={REWARD_COLORS.accent}
        title="Progress is unavailable"
        description="The reward ledger could not be read on this device yet. Pull to refresh or reopen this screen."
        icon={<MaterialIcons name="insights" size={32} color={REWARD_COLORS.accent} />}
      />
    );
  }

  const { level, streak, totalXp, xpToday, week, todayKey, todayFacts, dayComplete } = snapshot;
  const activeWeekDays = week.filter((day) => day.active).length;
  const moduleRows = buildTodayModuleRows(todayFacts);
  const momentumTile = MODULE_TILES.momentum;

  const primaryColumn = (
    <View style={styles.columnStack}>
      {/* Momentum Level Hero */}
      <HeroPanel
        backgroundColor={momentumTile.tile}
        inkColor={momentumTile.ink}
        eyebrow={`Level ${level.level} · ${level.title}`}
        stat={`${level.xpIntoLevel} XP`}
        caption={`${level.xpIntoLevel} / ${level.xpForNextLevel} XP · ${level.xpToNextLevel} XP to level ${level.level + 1}`}
        artwork={<MomentumMedal size={isCompact ? 64 : 78} />}
        accessibilityLabel={`Level ${level.level}, ${level.title}. ${level.xpIntoLevel} of ${level.xpForNextLevel} XP towards level ${level.level + 1}. ${level.xpToNextLevel} XP to go.`}
      >
        <View style={styles.heroBody}>
          <ProgressBar
            progress={level.ratio}
            accentColor={momentumTile.onTileFill}
            trackColor={momentumTile.onTileTrack}
            height={8}
            accessibilityLabel={`Level progress: ${level.xpIntoLevel} of ${level.xpForNextLevel} XP`}
          />
          <View style={styles.heroBadgeRow}>
            <View
              style={[
                styles.streakBadge,
                {
                  backgroundColor: 'rgba(48, 43, 34, 0.10)',
                  borderColor: 'rgba(48, 43, 34, 0.16)',
                },
              ]}
            >
              <FlameIcon
                size={14}
                bright={REWARD_HUES.streak.bright}
                lip={REWARD_HUES.streak.lip}
              />
              <Text variant="label" style={{ color: momentumTile.ink }}>
                {streak.current} {streak.current === 1 ? 'day' : 'days'} streak
              </Text>
            </View>
            {xpToday > 0 ? (
              <View
                style={[
                  styles.streakBadge,
                  {
                    backgroundColor: 'rgba(48, 43, 34, 0.08)',
                    borderColor: 'rgba(48, 43, 34, 0.14)',
                  },
                ]}
              >
                <Text variant="label" style={{ color: momentumTile.ink }}>
                  +{xpToday} XP today
                </Text>
              </View>
            ) : null}
          </View>
          {streak.atRisk ? (
            <View style={styles.atRiskRow}>
              <MaterialIcons name="info-outline" size={14} color={momentumTile.ink} />
              <Text variant="caption" style={[styles.atRiskText, { color: momentumTile.ink }]}>
                Today is still open — log any action to keep your streak alive.
              </Text>
            </View>
          ) : null}
        </View>
      </HeroPanel>

      {/* Core Metric Trio: Total XP, Best Streak, Current Streak */}
      <MetricTrio
        items={[
          {
            id: 'total-xp',
            value: totalXp.toLocaleString(),
            label: 'Total XP',
            accessibilityLabel: `Total XP: ${totalXp}`,
          },
          {
            id: 'best-streak',
            value: `${streak.longest}d`,
            label: 'Best streak',
            accessibilityLabel: `Best streak: ${streak.longest} days`,
          },
          {
            id: 'current-streak',
            value: `${streak.current}d`,
            label: 'Current streak',
            accessibilityLabel: `Current streak: ${streak.current} days`,
          },
        ]}
      />

      {/* Real Per-Module Summary Stats for Today */}
      <Card
        variant="header"
        headerTitle="Today by module"
        headerSubtitle={
          dayComplete
            ? 'Every scheduled habit is complete today.'
            : 'Real activity logged across your workspace today.'
        }
        className="mb-0"
      >
        <View style={styles.moduleList}>
          {moduleRows.map((row, index) => (
            <View
              key={row.id}
              style={[
                styles.moduleRow,
                index < moduleRows.length - 1
                  ? {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: tokens.border,
                    }
                  : null,
              ]}
            >
              <View style={[styles.moduleTileIcon, { backgroundColor: row.tile }]}>
                <MaterialIcons name={row.icon} size={18} color={row.ink} />
              </View>
              <View style={styles.moduleRowText}>
                <Text variant="label" style={{ color: tokens.text }}>
                  {row.label}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {row.detail}
                </Text>
              </View>
              <View
                style={[
                  styles.moduleCountPill,
                  {
                    backgroundColor: row.active ? tokens.surfaceElevated : tokens.surfaceSunken,
                    borderColor: tokens.border,
                  },
                ]}
              >
                <Text
                  variant="label"
                  style={[
                    styles.moduleCountText,
                    { color: row.active ? tokens.text : tokens.textMuted },
                  ]}
                >
                  {row.value}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );

  const secondaryColumn = (
    <View style={styles.columnStack}>
      {/* 7-Day Weekly Consistency Strip */}
      <Card
        variant="header"
        headerTitle="Your week"
        headerSubtitle={
          dayComplete
            ? 'Every habit is done today — that is a complete day.'
            : 'A day counts once any habit, task, focus session, workout, or meal is logged.'
        }
        headerRight={
          <View
            style={[
              styles.weekBadge,
              {
                backgroundColor: tokens.surfaceElevated,
                borderColor: tokens.border,
              },
            ]}
          >
            <Text variant="caption" style={[styles.weekBadgeText, { color: tokens.text }]}>
              {activeWeekDays}/{week.length} days
            </Text>
          </View>
        }
        className="mb-0"
      >
        <WeekStrip week={week} todayKey={todayKey} accent={REWARD_COLORS.accent} />
      </Card>

      {/* Daily Momentum Status */}
      <Card
        variant="header"
        headerTitle="Today's momentum"
        headerSubtitle="Live ledger totals for today."
        className="mb-0"
      >
        <View style={styles.momentumSummaryStack}>
          <View style={styles.momentumStatRow}>
            <Text variant="bodyMd" tone="muted">
              XP earned today
            </Text>
            <Text variant="label" style={[styles.tabularValue, { color: tokens.text }]}>
              +{xpToday} XP
            </Text>
          </View>
          <View
            style={[
              styles.momentumStatRow,
              { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tokens.border },
            ]}
          >
            <Text variant="bodyMd" tone="muted">
              Streak status
            </Text>
            <Text variant="label" style={{ color: tokens.text }}>
              {streak.activeToday
                ? 'Active today'
                : streak.atRisk
                  ? 'Open today'
                  : 'Ready to start'}
            </Text>
          </View>
          <View
            style={[
              styles.momentumStatRow,
              { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tokens.border },
            ]}
          >
            <Text variant="bodyMd" tone="muted">
              Next level
            </Text>
            <Text variant="label" style={[styles.tabularValue, { color: tokens.text }]}>
              {level.xpToNextLevel} XP to go
            </Text>
          </View>
        </View>
      </Card>
    </View>
  );

  return <TwoColumnGrid primary={primaryColumn} secondary={secondaryColumn} />;
}

const styles = StyleSheet.create({
  skeletonStack: {
    gap: spacing.lg,
  },
  columnStack: {
    gap: spacing.lg,
  },
  heroBody: {
    gap: spacing.sm + 2,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  atRiskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  atRiskText: {
    opacity: 0.85,
    flexShrink: 1,
  },
  weekBadge: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  weekBadgeText: {
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
  },
  moduleList: {
    gap: 2,
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
  },
  moduleTileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  moduleRowText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  moduleCountPill: {
    minWidth: 36,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleCountText: {
    fontVariant: ['tabular-nums'],
  },
  momentumSummaryStack: {
    gap: 2,
  },
  momentumStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: spacing.md,
  },
  tabularValue: {
    fontVariant: ['tabular-nums'],
  },
});
