import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { useAppTheme } from '@/core/providers/themeContext';
import { ModuleArt } from '@/core/ui/artwork/ModuleArt';
import { HeroPanel } from '@/core/ui/layout/HeroPanel';
import { ProgressBar } from '@/core/ui/ProgressBar';
import { ProgressRing } from '@/core/ui/ProgressRing';
import { Text } from '@/core/ui/Text';
import { CALORIES_HERO_BAR_HEIGHT } from './caloriesHero.visual';
import { formatDayContext, formatGrams, formatKcal } from './caloriesFormat';
import type { MacroSummaryRow } from './CaloriesMacroSummary';

const MACRO_HERO_COLORS: Record<string, string> = {
  protein: '#7C4DFF',
  carbs: '#D97706',
  fats: '#2563EB',
};

const COMPACT_BREAKPOINT = 440;

type Props = {
  /** The `metric` headline: "1,400 kcal left" / "400 kcal over" (rendered once). */
  label: string;
  /** Calories logged on the day the summary describes. */
  consumed: number;
  /** Daily calorie goal. */
  goal: number;
  over: boolean;
  /** Goal progress percent (0–100, capped). */
  percent: number;
  /** Amount over goal; only rendered when `over`. */
  overBy: number;
  /** Day the summary describes (local date key). */
  dateKey: string;
  /** Contrast-resolved bar fill for `tokens.surface` (`caloriesHeroVisual.barFill`). */
  barFill: string;
  /** Muted caption ink on the hero face. */
  mutedInk: string;
  /** Metric ink on the hero face (dark ink on mint HeroPanel). */
  metricInk: string;
  /** Inline macro progress rows (Protein / Carbs / Fat) displayed inside the mint hero. */
  macroRows?: MacroSummaryRow[];
  onEditGoal: () => void;
};

/**
 * Momentum Mosaic Nutrition Studio hero:
 * Mint HeroPanel (`MODULE_TILES.nutrition`) with a high-contrast animated
 * calorie ring, dominant remaining/over headline, inline Protein / Carbs / Fat
 * bars, `ModuleArt kind="nutrition"`, and a contrast-guaranteed ProgressBar
 * footer strip.
 */
export function CaloriesDailyHero({
  label,
  consumed,
  goal,
  over,
  percent,
  overBy,
  dateKey,
  barFill,
  mutedInk,
  metricInk,
  macroRows = [],
  onEditGoal,
}: Props) {
  const { tokens } = useAppTheme();
  const { width } = useWindowDimensions();
  const isCompact = width < COMPACT_BREAKPOINT;
  const ringSize = isCompact ? 104 : 118;
  const fraction = goal > 0 ? Math.min(1, Math.max(0, percent / 100)) : 0;

  return (
    <HeroPanel
      backgroundColor={MODULE_TILES.nutrition.tile}
      inkColor={MODULE_TILES.nutrition.ink}
      style={styles.panel}
      footer={
        <View
          style={[
            styles.progressStrip,
            {
              backgroundColor: tokens.surface,
              borderColor: tokens.border,
            },
          ]}
        >
          <View style={styles.progressStripHeader}>
            <Text variant="caption" tone="muted">
              {goal > 0 ? `${Math.round(percent)}% of daily goal` : 'No daily goal set'}
            </Text>
            {over ? (
              <Text variant="caption" tone="warning">
                {formatKcal(overBy)} kcal over goal
              </Text>
            ) : null}
          </View>
          <ProgressBar
            progress={fraction}
            accentColor={barFill}
            height={CALORIES_HERO_BAR_HEIGHT}
            accessibilityLabel="Daily calories progress"
          />
        </View>
      }
    >
      <View style={[styles.bodyRow, isCompact && styles.bodyColumn]}>
        {/* Left: Animated calorie ring */}
        <View style={styles.ringColumn}>
          <ProgressRing
            progress={fraction}
            size={ringSize}
            stroke={11}
            accentColor={over ? '#B42318' : MODULE_TILES.nutrition.onTileFill}
            trackColor={MODULE_TILES.nutrition.onTileTrack}
            accessibilityLabel={`${formatKcal(consumed)} kilocalories logged`}
          >
            <Text
              variant="titleMd"
              style={[styles.ringNumber, { color: MODULE_TILES.nutrition.ink }]}
            >
              {formatKcal(consumed)}
            </Text>
            <Text
              variant="caption"
              style={[styles.ringCaption, { color: MODULE_TILES.nutrition.ink }]}
            >
              kcal logged
            </Text>
          </ProgressRing>
        </View>

        {/* Right: Daily energy headline + inline macro progress bars */}
        <View style={styles.infoColumn}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowCluster}>
              <ModuleArt kind="nutrition" size={28} />
              <Text
                variant="caption"
                style={[styles.eyebrow, { color: MODULE_TILES.nutrition.ink }]}
              >
                DAILY ENERGY
              </Text>
            </View>
            <Pressable
              onPress={onEditGoal}
              accessibilityRole="button"
              accessibilityLabel="Edit daily calorie goal"
              style={[
                styles.editGoalPill,
                {
                  backgroundColor: 'rgba(255, 255, 255, 0.56)',
                  borderColor: 'rgba(29, 56, 49, 0.18)',
                  minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : 34,
                },
              ]}
            >
              <Text variant="label" style={{ color: MODULE_TILES.nutrition.ink }}>
                Edit goal
              </Text>
            </Pressable>
          </View>

          <Text variant="metric" style={{ color: metricInk }}>
            {label}
          </Text>

          <Text variant="caption" style={[styles.contextLine, { color: mutedInk }]}>
            {formatDayContext(dateKey)} · {formatKcal(consumed)} of {formatKcal(goal)} kcal logged
          </Text>

          {macroRows.length > 0 ? (
            <View style={styles.macroList}>
              {macroRows.map((row) => {
                const fill = MACRO_HERO_COLORS[row.key] ?? MODULE_TILES.nutrition.onTileFill;
                const pct = Math.min(100, Math.max(0, row.percent));
                return (
                  <View key={row.key} style={styles.macroRow}>
                    <View style={styles.macroLabelRow}>
                      <Text
                        variant="caption"
                        style={[styles.macroName, { color: MODULE_TILES.nutrition.ink }]}
                      >
                        {row.label}
                      </Text>
                      <Text
                        variant="caption"
                        style={[styles.macroNumbers, { color: MODULE_TILES.nutrition.ink }]}
                      >
                        {formatGrams(row.actual)} / {formatGrams(row.target)} g
                      </Text>
                    </View>
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                      style={[
                        styles.macroTrack,
                        { backgroundColor: MODULE_TILES.nutrition.onTileTrack },
                      ]}
                    >
                      <View
                        style={[
                          styles.macroFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: fill,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </HeroPanel>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginBottom: spacing.md,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  bodyColumn: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.md,
  },
  ringColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ringNumber: {
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    lineHeight: 24,
  },
  ringCaption: {
    opacity: 0.78,
    fontSize: 11,
  },
  infoColumn: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 2,
  },
  eyebrowCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    letterSpacing: 0.6,
    fontWeight: '700',
    opacity: 0.78,
  },
  editGoalPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  contextLine: {
    opacity: 0.85,
  },
  macroList: {
    marginTop: spacing.sm,
    gap: 9,
  },
  macroRow: {
    gap: 4,
  },
  macroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  macroName: {
    fontWeight: '700',
  },
  macroNumbers: {
    fontVariant: ['tabular-nums'],
    opacity: 0.86,
  },
  macroTrack: {
    height: 7,
    borderRadius: radius.full,
    overflow: 'hidden',
    width: '100%',
  },
  macroFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  progressStrip: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 6,
  },
  progressStripHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
});
