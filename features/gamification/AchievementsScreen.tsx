import { MaterialIcons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { REWARD_COLORS } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing, typography } from '@/core/theme/designTokens';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { SkeletonBlock } from '@/core/ui/SkeletonBlock';
import { StatBlock } from '@/core/ui/StatBlock';
import { LevelHero } from './LevelHero';
import { WeekStrip } from './WeekStrip';
import { useGamification } from './gamificationContext';

function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  const { tokens } = useAppTheme();
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={{ ...typography.titleMd, color: tokens.text }}>{title}</Text>
      {hint ? (
        <Text style={{ ...typography.caption, color: tokens.textMuted, marginTop: spacing.xs }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Compact Level & Streak summary sheet. Shows current level, XP totals,
 * daily streak, and weekly activity strip — without retired daily quests,
 * 36-tier badge grids, or streak freezes.
 */
export function AchievementsScreen() {
  const { snapshot, isLoading } = useGamification();

  if (isLoading && !snapshot) {
    return (
      <View style={{ gap: spacing.lg }}>
        <SkeletonBlock height={108} radius={radius.xl} />
        <SkeletonBlock height={72} radius={radius.lg} />
        <SkeletonBlock height={120} radius={radius.lg} />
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

  return (
    <View>
      <ScreenSection>
        <LevelHero level={snapshot.level} streak={snapshot.streak} size="full" />
      </ScreenSection>

      <ScreenSection>
        <View className="flex-row" style={{ gap: spacing.md }}>
          <StatBlock
            accentColor={REWARD_COLORS.accent}
            value={snapshot.totalXp}
            label="Total XP"
            detail={`${snapshot.xpToday} today`}
            className="flex-1"
          />
          <StatBlock
            accentColor={REWARD_COLORS.streak}
            value={snapshot.streak.longest}
            label="Best streak"
            detail={`${snapshot.streak.current} current`}
            className="flex-1"
          />
        </View>
      </ScreenSection>

      <ScreenSection className="mb-0">
        <SectionHeading
          title="This week"
          hint={
            snapshot.dayComplete
              ? 'Every habit is done today — that is a complete day.'
              : 'A day counts once any habit, task, focus session, workout, or meal is logged.'
          }
        />
        <Card innerClassName="p-3" className="mb-0">
          <WeekStrip
            week={snapshot.week}
            todayKey={snapshot.todayKey}
            accent={REWARD_COLORS.accent}
          />
        </Card>
      </ScreenSection>
    </View>
  );
}
