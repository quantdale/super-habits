import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SECTION_HUES } from '@/constants/sectionColors';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { PillChip } from '@/core/ui/PillChip';
import { TextField } from '@/core/ui/TextField';
import { ValidationError } from '@/core/ui/ValidationError';
import { radius, spacing } from '@/core/theme/designTokens';
import type { MealType } from './types';

type MealOption = {
  value: MealType;
  label: string;
};

type CaloriesEntryFieldsProps = {
  fieldIdPrefix: string;
  allowFractionalMacros?: boolean;
  food: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  mealType: MealType;
  mealOptions: readonly MealOption[];
  computedKcal: number;
  calorieError: string | null;
  accentColor: string;
  onFoodChange: (value: string) => void;
  onProteinChange: (value: string) => void;
  onCarbsChange: (value: string) => void;
  onFatsChange: (value: string) => void;
  onFiberChange: (value: string) => void;
  onMealTypeChange: (value: MealType) => void;
  footer: ReactNode;
};

export function CaloriesEntryFields({
  fieldIdPrefix,
  allowFractionalMacros = false,
  food,
  protein,
  carbs,
  fats,
  fiber,
  mealType,
  mealOptions,
  computedKcal,
  calorieError,
  accentColor,
  onFoodChange,
  onProteinChange,
  onCarbsChange,
  onFatsChange,
  onFiberChange,
  onMealTypeChange,
  footer,
}: CaloriesEntryFieldsProps) {
  const { tokens } = useAppTheme();
  const berryBright = SECTION_HUES.calories.bright;
  const berryLip = SECTION_HUES.calories.lip;

  return (
    <>
      <TextField
        label="Food"
        nativeID={`${fieldIdPrefix}-food`}
        accessibilityLabel={`Calories ${fieldIdPrefix === 'cal-edit' ? 'edit' : 'entry'} food`}
        value={food}
        onChangeText={onFoodChange}
        placeholder="Greek yogurt"
      />
      <View className="flex-row flex-wrap gap-2">
        <View className="min-w-[160px] grow basis-[45%]">
          <NumberStepperField
            label="Protein"
            inputAccessibilityLabel={`Calories ${fieldIdPrefix === 'cal-edit' ? 'edit' : 'entry'} protein`}
            value={protein}
            onChange={onProteinChange}
            min={0}
            max={999}
            step={5}
            allowDecimal={allowFractionalMacros}
            unit="g"
            placeholder="0"
            accentColor={berryBright}
            lipColor={berryLip}
          />
        </View>
        <View className="min-w-[160px] grow basis-[45%]">
          <NumberStepperField
            label="Carbs"
            inputAccessibilityLabel={`Calories ${fieldIdPrefix === 'cal-edit' ? 'edit' : 'entry'} carbs`}
            value={carbs}
            onChange={onCarbsChange}
            min={0}
            max={999}
            step={5}
            allowDecimal={allowFractionalMacros}
            unit="g"
            placeholder="0"
            accentColor={berryBright}
            lipColor={berryLip}
          />
        </View>
        <View className="min-w-[160px] grow basis-[45%]">
          <NumberStepperField
            label="Fats"
            inputAccessibilityLabel={`Calories ${fieldIdPrefix === 'cal-edit' ? 'edit' : 'entry'} fat`}
            value={fats}
            onChange={onFatsChange}
            min={0}
            max={999}
            step={5}
            allowDecimal={allowFractionalMacros}
            unit="g"
            placeholder="0"
            accentColor={berryBright}
            lipColor={berryLip}
          />
        </View>
        <View className="min-w-[160px] grow basis-[45%]">
          <NumberStepperField
            label="Fiber"
            inputAccessibilityLabel={`Calories ${fieldIdPrefix === 'cal-edit' ? 'edit' : 'entry'} fiber`}
            value={fiber}
            onChange={onFiberChange}
            min={0}
            max={999}
            step={1}
            allowDecimal={allowFractionalMacros}
            unit="g"
            placeholder="0"
            accentColor={berryBright}
            lipColor={berryLip}
          />
        </View>
      </View>
      <View
        className="mb-3"
        style={{
          backgroundColor: tokens.surfaceSunken,
          borderRadius: radius.lg,
          padding: spacing.md,
        }}
      >
        <View className="flex-row items-center gap-3">
          <Text variant="bodyMd" tone="muted">
            Calories (kcal)
          </Text>
          <Text variant="metric" style={{ flex: 1, textAlign: 'right', color: tokens.text }}>
            {computedKcal > 0 ? computedKcal : 0}
          </Text>
        </View>
      </View>
      <Text className="mb-2 text-sm font-medium" style={{ color: tokens.textMuted }}>
        Meal
      </Text>
      <View className="mb-4 flex-row flex-wrap">
        {mealOptions.map(({ value, label }) => (
          <PillChip
            key={value}
            label={label}
            active={mealType === value}
            color={accentColor}
            onPress={() => onMealTypeChange(value)}
          />
        ))}
      </View>
      <ValidationError message={calorieError} />
      {footer}
    </>
  );
}
