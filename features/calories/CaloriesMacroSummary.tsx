import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { Text } from '@/core/ui/Text';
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
      <View className="mb-3 flex-row items-center justify-between gap-2">
        <Text variant="titleMd">Daily macro breakdown</Text>
        <Button
          label="Edit targets"
          variant="ghost"
          size="sm"
          accessibilityLabel="Edit daily macro targets"
          onPress={onEditTargets}
        />
      </View>

      <View className="mb-3 flex-row gap-2">
        {tileItems.map((item) => (
          <View
            key={item.key}
            className="min-w-0 flex-1 gap-0.5 rounded-2xl border px-[10px] py-3"
            style={{
              backgroundColor: tokens.surfaceSunken,
              borderColor: tokens.border,
            }}
          >
            <Text
              variant="titleMd"
              className="font-extrabold tabular-nums"
              style={{ color: tokens.text }}
            >
              {formatGrams(item.value)}g
            </Text>
            <Text variant="caption" tone="muted">
              {item.label}
            </Text>
          </View>
        ))}
      </View>

      {rows.length > 0 ? (
        <View className="gap-3">
          {rows.map((row) => (
            <View key={row.key}>
              <View className="mb-[5px] flex-row flex-wrap items-center justify-between gap-1">
                <Text variant="bodyMd">{row.label}</Text>
                <View className="flex-row items-center gap-2">
                  <Text variant="bodyMd" className="tabular-nums" style={{ color: tokens.text }}>
                    {formatGrams(row.actual)}g / {formatGrams(row.target)}g
                  </Text>
                  <Text variant="caption" className="tabular-nums" style={{ color: mutedInk }}>
                    {row.over
                      ? `${formatGrams(row.actual - row.target)}g over`
                      : `${row.remaining}g left`}
                  </Text>
                </View>
              </View>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no"
                className="overflow-hidden rounded-full"
                style={{
                  height: CALORIES_MINI_BAR_HEIGHT,
                  backgroundColor: tokens.surfaceSunken,
                }}
              >
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, row.percent))}%`,
                    backgroundColor: barFill,
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text variant="caption" tone="muted" className="mt-0.5">
          Set macro targets to track daily Protein, Carbs, and Fat goals.
        </Text>
      )}
    </Card>
  );
}
