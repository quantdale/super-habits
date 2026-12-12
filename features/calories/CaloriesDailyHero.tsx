import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { size } from '@/core/theme/designTokens';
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
  const { width } = useWindowDimensions();
  const isCompact = width < COMPACT_BREAKPOINT;
  const ringSize = isCompact ? 104 : 118;
  const fraction = goal > 0 ? Math.min(1, Math.max(0, percent / 100)) : 0;

  return (
    <View className="mb-3">
      <HeroPanel
        backgroundColor={MODULE_TILES.nutrition.tile}
        inkColor={MODULE_TILES.nutrition.ink}
        footer={
          <View
            className="gap-1.5 rounded-2xl border px-3 py-[10px]"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.72)',
              borderColor: 'rgba(29, 56, 49, 0.16)',
            }}
          >
            <View className="flex-row flex-wrap items-center justify-between gap-1">
              <Text
                variant="caption"
                className="font-semibold"
                style={{ color: MODULE_TILES.nutrition.ink }}
              >
                {goal > 0 ? `${Math.round(percent)}% of daily goal` : 'No daily goal set'}
              </Text>
              {over ? (
                <Text variant="caption" className="font-semibold" style={{ color: '#9A3412' }}>
                  {formatKcal(overBy)} kcal over goal
                </Text>
              ) : null}
            </View>
            <ProgressBar
              progress={fraction}
              accentColor={barFill}
              trackColor="rgba(29, 56, 49, 0.14)"
              height={CALORIES_HERO_BAR_HEIGHT}
              accessibilityLabel="Daily calories progress"
            />
          </View>
        }
      >
        <View
          className={isCompact ? 'flex-col items-stretch gap-3' : 'flex-row items-center gap-4'}
        >
          {/* Left: Animated calorie ring */}
          <View className="shrink-0 items-center justify-center">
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
                className="font-extrabold leading-6 tabular-nums"
                style={{ color: MODULE_TILES.nutrition.ink }}
              >
                {formatKcal(consumed)}
              </Text>
              <Text
                variant="caption"
                className="opacity-[0.78]"
                style={{ color: MODULE_TILES.nutrition.ink, fontSize: 11 }}
              >
                kcal logged
              </Text>
            </ProgressRing>
          </View>

          {/* Right: Daily energy headline + inline macro progress bars */}
          <View className="min-w-0 flex-1 gap-1">
            <View className="mb-0.5 flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-1.5">
                <ModuleArt kind="nutrition" size={28} />
                <Text
                  variant="caption"
                  className="font-bold tracking-[0.6px] opacity-[0.78]"
                  style={{ color: MODULE_TILES.nutrition.ink }}
                >
                  DAILY ENERGY
                </Text>
              </View>
              <Pressable
                onPress={onEditGoal}
                accessibilityRole="button"
                accessibilityLabel="Edit daily calorie goal"
                className="justify-center rounded-full border px-3 py-[5px] active:opacity-85"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.56)',
                  borderColor: 'rgba(29, 56, 49, 0.18)',
                  minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : 34,
                }}
              >
                <Text variant="label" style={{ color: MODULE_TILES.nutrition.ink }}>
                  Edit goal
                </Text>
              </Pressable>
            </View>

            <Text variant="metric" style={{ color: metricInk }}>
              {label}
            </Text>

            <Text variant="caption" className="opacity-85" style={{ color: mutedInk }}>
              {formatDayContext(dateKey)} · {formatKcal(consumed)} of {formatKcal(goal)} kcal logged
            </Text>

            {macroRows.length > 0 ? (
              <View className="mt-2 gap-[9px]">
                {macroRows.map((row) => {
                  const fill = MACRO_HERO_COLORS[row.key] ?? MODULE_TILES.nutrition.onTileFill;
                  const pct = Math.min(100, Math.max(0, row.percent));
                  return (
                    <View key={row.key} className="gap-1">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text
                          variant="caption"
                          className="font-bold"
                          style={{ color: MODULE_TILES.nutrition.ink }}
                        >
                          {row.label}
                        </Text>
                        <Text
                          variant="caption"
                          className="tabular-nums opacity-[0.86]"
                          style={{ color: MODULE_TILES.nutrition.ink }}
                        >
                          {formatGrams(row.actual)} / {formatGrams(row.target)} g
                        </Text>
                      </View>
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                        className="h-[7px] w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: MODULE_TILES.nutrition.onTileTrack }}
                      >
                        <View
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: fill,
                          }}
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
    </View>
  );
}
