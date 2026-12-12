import { MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useState, memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { Text } from '@/core/ui/Text';
import { TextField } from '@/core/ui/TextField';
import { FrequentFoodChips, SavedMealChips } from './SavedMealChips';
import { QuickAddKcal } from './QuickAddKcal';
import { filterSavedMeals } from './calories.domain';
import type { FrequentFood } from './calories.domain';
import type { SavedMeal } from './types';

/**
 * Search-first add (Diary mode): query the saved-meal catalog inline, pick a
 * match, or fall through to the manual-add modal for a new food.
 */
export const DiaryQuickAddSearch = memo(function DiaryQuickAddSearch({
  accentColor,
  allSavedMeals,
  onSelectSavedMeal,
  onBrowseSavedMeals,
  onManualAdd,
}: {
  accentColor: string;
  allSavedMeals: SavedMeal[];
  onSelectSavedMeal: (meal: SavedMeal) => void;
  onBrowseSavedMeals: () => void;
  onManualAdd: (query: string) => void;
}) {
  const { tokens, sectionAccents } = useAppTheme();
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    if (!query.trim()) return [];
    return filterSavedMeals(allSavedMeals, query).slice(0, 4);
  }, [allSavedMeals, query]);

  const handleSelect = (meal: SavedMeal) => {
    setQuery('');
    onSelectSavedMeal(meal);
  };

  return (
    <View style={styles.searchBlock}>
      <TextField
        label="Search saved meals"
        value={query}
        onChangeText={setQuery}
        placeholder="Chicken breast"
      />

      {query.trim() ? (
        matches.length > 0 ? (
          <View className="mb-3 gap-2">
            <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
              Matches
            </Text>
            {matches.map((meal) => (
              <Pressable
                key={meal.id}
                onPress={() => handleSelect(meal)}
                className="rounded-2xl px-4 py-3"
                style={{ backgroundColor: sectionAccents.calories.tint }}
              >
                <Text className="text-sm font-medium" style={{ color: tokens.text }}>
                  {meal.food_name}
                </Text>
                <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
                  {meal.calories} kcal · P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g
                  {meal.fiber > 0 ? ` · Fi ${meal.fiber}g` : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View
            className="mb-3 rounded-2xl px-4 py-3"
            style={{ backgroundColor: tokens.surfaceSunken }}
          >
            <Text className="text-sm" style={{ color: tokens.textMuted }}>
              No saved meal matches “{query.trim()}”. Use Manual add to log it as a new food.
            </Text>
          </View>
        )
      ) : null}

      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button
            label="Browse saved"
            variant="ghost"
            size="sm"
            disabled={allSavedMeals.length === 0}
            onPress={onBrowseSavedMeals}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Manual add"
            size="sm"
            onPress={() => onManualAdd(query)}
            color={accentColor}
          />
        </View>
      </View>
    </View>
  );
});

type Props = {
  accentColor: string;
  recentMeals: SavedMeal[];
  frequentFoods: FrequentFood[];
  savedMealCount: number;
  onSelectSavedMeal: (meal: SavedMeal) => void;
  onSelectFrequentFood: (food: FrequentFood) => void;
  onQuickAddKcal: (kcal: number) => Promise<void>;
  onBrowseSavedMeals: () => void;
  /** Optional quick shortcut row to open custom food modal. */
  onCustomFood?: () => void;
  /** Optional body slot (search-first add in Diary mode). */
  children?: ReactNode;
};

/**
 * Momentum Mosaic Quick log card (right rail on desktop, stacked on mobile):
 * Fast entry shortcuts — recent meals, frequent foods, quick-add kcal,
 * custom food shortcut, and saved-meal search/browse.
 */
export function CalorieQuickLogCard({
  accentColor,
  recentMeals,
  frequentFoods,
  savedMealCount,
  onSelectSavedMeal,
  onSelectFrequentFood,
  onQuickAddKcal,
  onBrowseSavedMeals,
  onCustomFood,
  children,
}: Props) {
  const { tokens } = useAppTheme();

  return (
    <Card className="mb-4">
      <View style={styles.headerRow}>
        <Text variant="titleMd">Quick log</Text>
        {savedMealCount > 0 ? (
          <Button
            label={`Saved (${savedMealCount})`}
            variant="ghost"
            icon="search"
            size="sm"
            accessibilityLabel={`Browse saved meals (${savedMealCount})`}
            onPress={onBrowseSavedMeals}
          />
        ) : null}
      </View>

      {onCustomFood ? (
        <Pressable
          onPress={onCustomFood}
          accessibilityRole="button"
          accessibilityLabel="Log custom food"
          style={[
            styles.customFoodRow,
            {
              backgroundColor: tokens.surfaceSunken,
              borderColor: tokens.border,
            },
          ]}
        >
          <View style={[styles.customFoodIcon, { backgroundColor: MODULE_TILES.today.tile }]}>
            <MaterialIcons name="restaurant" size={18} color={MODULE_TILES.today.ink} />
          </View>
          <View style={styles.customFoodMeta}>
            <Text variant="bodyMd" style={styles.customFoodTitle}>
              Custom food
            </Text>
            <Text variant="caption" tone="muted">
              Enter your own macros &amp; portion
            </Text>
          </View>
          <View
            style={[
              styles.customFoodPlus,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <MaterialIcons name="add" size={18} color={tokens.text} />
          </View>
        </Pressable>
      ) : null}

      <SavedMealChips meals={recentMeals} onSelect={onSelectSavedMeal} />
      <FrequentFoodChips foods={frequentFoods} onSelect={onSelectFrequentFood} />
      <QuickAddKcal onSubmit={onQuickAddKcal} accentColor={accentColor} />
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm + 2,
  },
  customFoodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  customFoodIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customFoodMeta: {
    flex: 1,
    minWidth: 0,
  },
  customFoodTitle: {
    fontWeight: '600',
  },
  customFoodPlus: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBlock: {
    marginTop: spacing.xs,
  },
});
