import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { toDateKey } from '@/lib/time';
import { CaloriesEntryFields } from './CaloriesEntryFields';
import { MealGroupedDayLog } from './MealGroupedDayLog';
import type { MealGroup } from './MealGroupedDayLog';
import type { PortionUnit } from './portionScaler';
import { formatDayContextLabel } from './caloriesFormat';
import type { CalorieEntry, MealType } from './types';

/**
 * Which day the form is logging to, and a one-tap way back to today.
 */
function DayContextLine({
  logDateKey,
  onLogToToday,
  accentColor,
}: {
  logDateKey: string;
  onLogToToday: () => void;
  accentColor: string;
}) {
  const { tokens } = useAppTheme();
  const isToday = logDateKey === toDateKey();

  return (
    <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
      <Text variant="caption" tone="muted" accessibilityLabel="Calories logging day">
        {isToday ? 'Logging to today' : `Logging to ${formatDayContextLabel(logDateKey)}`}
      </Text>
      {isToday ? null : (
        <Pressable
          onPress={onLogToToday}
          accessibilityRole="button"
          accessibilityLabel="Log to today"
          className="rounded-full px-3 py-1.5"
          style={{ backgroundColor: `${accentColor}18` }}
        >
          <Text variant="label" style={{ color: tokens.text }}>
            Today
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export type CaloriesFormViewProps = {
  accentColor: string;
  /** Face of this view's ONE primary action (the "Add entry" CTA). */
  primaryActionColor: string;
  groups: MealGroup[];
  collapsedMeals: Partial<Record<MealType, boolean>>;
  /** Local day every control in this view logs to. */
  logDateKey: string;
  /** Return the shared day selection to today. */
  onLogToToday: () => void;
  food: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  mealType: MealType;
  mealOptions: readonly { value: MealType; label: string }[];
  computedKcal: number;
  calorieError: string | null;
  quantity: string;
  portionUnit: PortionUnit;
  isScalingActive: boolean;
  /** Day-log write failure (a failed delete must never look deleted). */
  error?: string | null;
  onQuantityChange: (value: string) => void;
  onPortionUnitChange: (unit: PortionUnit) => void;
  onFoodChange: (value: string) => void;
  onProteinChange: (value: string) => void;
  onCarbsChange: (value: string) => void;
  onFatsChange: (value: string) => void;
  onFiberChange: (value: string) => void;
  onMealTypeChange: (value: MealType) => void;
  onAddEntry: () => void;
  onAddToMeal?: (mealType: MealType) => void;
  onToggleGroup: (mealType: MealType) => void;
  onEditEntry: (entry: CalorieEntry) => void;
  onDeleteEntry: (entry: CalorieEntry) => void;
};

/**
 * Form mode (Momentum Mosaic Nutrition Studio): inline manual macro & portion
 * entry card in the primary column, followed by the compact meal-grouped diary.
 * Quick-log shortcuts and macro breakdown live in the secondary rail.
 */
export function CaloriesFormView({
  accentColor,
  primaryActionColor,
  groups,
  collapsedMeals,
  logDateKey,
  onLogToToday,
  food,
  protein,
  carbs,
  fats,
  fiber,
  mealType,
  mealOptions,
  computedKcal,
  calorieError,
  quantity,
  portionUnit,
  isScalingActive,
  error,
  onQuantityChange,
  onPortionUnitChange,
  onFoodChange,
  onProteinChange,
  onCarbsChange,
  onFatsChange,
  onFiberChange,
  onMealTypeChange,
  onAddEntry,
  onAddToMeal,
  onToggleGroup,
  onEditEntry,
  onDeleteEntry,
}: CaloriesFormViewProps) {
  return (
    <>
      <ScreenSection>
        <Card className="mb-0">
          <View className="mb-2 flex-row items-center justify-between">
            <Text variant="titleMd">Log food</Text>
          </View>
          <DayContextLine
            logDateKey={logDateKey}
            onLogToToday={onLogToToday}
            accentColor={accentColor}
          />
          <CaloriesEntryFields
            fieldIdPrefix="cal-entry"
            food={food}
            protein={protein}
            carbs={carbs}
            fats={fats}
            fiber={fiber}
            mealType={mealType}
            mealOptions={mealOptions}
            computedKcal={computedKcal}
            calorieError={calorieError}
            accentColor={accentColor}
            quantity={quantity}
            portionUnit={portionUnit}
            isScalingActive={isScalingActive}
            onQuantityChange={onQuantityChange}
            onPortionUnitChange={onPortionUnitChange}
            onFoodChange={onFoodChange}
            onProteinChange={onProteinChange}
            onCarbsChange={onCarbsChange}
            onFatsChange={onFatsChange}
            onFiberChange={onFiberChange}
            onMealTypeChange={onMealTypeChange}
            footer={
              <Button
                label="Add entry"
                accessibilityLabel="Save calorie entry"
                size="lg"
                onPress={onAddEntry}
                color={primaryActionColor}
              />
            }
          />
        </Card>
      </ScreenSection>

      <ScreenSection accessibilityLabel="Daily log">
        <MealGroupedDayLog
          groups={groups}
          collapsedMeals={collapsedMeals}
          accentColor={accentColor}
          dateKey={logDateKey}
          error={error}
          onAddToMeal={onAddToMeal}
          onToggleGroup={onToggleGroup}
          onEditEntry={onEditEntry}
          onDeleteEntry={onDeleteEntry}
        />
      </ScreenSection>
    </>
  );
}
