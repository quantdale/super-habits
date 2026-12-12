import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { Text } from '@/core/ui/Text';
import { radius, spacing } from '@/core/theme/designTokens';
import { CALORIES_MINI_BAR_HEIGHT } from './caloriesHero.visual';
import { formatGrams } from './caloriesFormat';

export type MacroSummaryRow = {
  key: string;
  label: string;
  actual: number;
  target: number;
  percent: number;
  remaining: number;
  over: boolean;
};

type MacroTotals = {
  protein: number;
  carbs: number;
  fats: number;
  fiber?: number;
};

type Props = {
  rows: MacroSummaryRow[];
  /** Raw daily macro totals for the 3-tile breakdown (works even if targets are 0). */
  totals?: MacroTotals;
  /** Resolved fill for the flat face (`caloriesHeroVisual.barFill`). */
  barFill: string;
  /** Contrast-resolved muted ink for the flat face. */
  mutedInk: string;
  onEditTargets: () => void;
};

/**
 * Daily macro breakdown card (Momentum Mosaic right-rail panel):
 * - 3 crisp metric tiles showing logged Protein, Carbs, and Fat grams
 * - Target progress rows with remaining/over grams and 8px progress bars
 *   (preserving the contrast contract and decorative accessibility semantics).
 */
export function CaloriesMacroSummary({ rows, totals, barFill, mutedInk, onEditTargets }: Props) {
  const { tokens } = useAppTheme();

  const tileItems = [
    {
      key: 'protein',
      label: 'Protein',
      value: totals?.protein ?? rows.find((r) => r.key === 'protein')?.actual ?? 0,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      value: totals?.carbs ?? rows.find((r) => r.key === 'carbs')?.actual ?? 0,
    },
    {
      key: 'fats',
      label: 'Fat',
      value: totals?.fats ?? rows.find((r) => r.key === 'fats')?.actual ?? 0,
    },
  ] as const;

  return (
    <Card className="mb-4">
      <View style={styles.headerRow}>
        <Text variant="titleMd">Daily macro breakdown</Text>
        <Button
          label="Edit targets"
          variant="ghost"
          size="sm"
          accessibilityLabel="Edit daily macro targets"
          onPress={onEditTargets}
        />
      </View>

      <View style={styles.tileRow}>
        {tileItems.map((item) => (
          <View
            key={item.key}
            style={[
              styles.tile,
              {
                backgroundColor: tokens.surfaceSunken,
                borderColor: tokens.border,
              },
            ]}
          >
            <Text variant="titleMd" style={[styles.tileValue, { color: tokens.text }]}>
              {formatGrams(item.value)}g
            </Text>
            <Text variant="caption" tone="muted">
              {item.label}
            </Text>
          </View>
        ))}
      </View>

      {rows.length > 0 ? (
        <View style={styles.barsList}>
          {rows.map((row) => (
            <View key={row.key}>
              <View style={styles.rowHeader}>
                <Text variant="bodyMd">{row.label}</Text>
                <View style={styles.rowValues}>
                  <Text variant="bodyMd" style={[styles.tabular, { color: tokens.text }]}>
                    {formatGrams(row.actual)}g / {formatGrams(row.target)}g
                  </Text>
                  <Text variant="caption" style={[styles.tabular, { color: mutedInk }]}>
                    {row.over
                      ? `${formatGrams(row.actual - row.target)}g over`
                      : `${row.remaining}g left`}
                  </Text>
                </View>
              </View>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{
                  height: CALORIES_MINI_BAR_HEIGHT,
                  borderRadius: radius.full,
                  backgroundColor: tokens.surfaceSunken,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    width: `${Math.min(100, Math.max(0, row.percent))}%`,
                    height: '100%',
                    borderRadius: radius.full,
                    backgroundColor: barFill,
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text variant="caption" tone="muted" style={styles.emptyTargetsNote}>
          Set macro targets to track daily Protein, Carbs, and Fat goals.
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm + 4,
    gap: 2,
  },
  tileValue: {
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  barsList: {
    gap: spacing.md,
  },
  rowHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: 5,
  },
  rowValues: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  emptyTargetsNote: {
    marginTop: 2,
  },
});
