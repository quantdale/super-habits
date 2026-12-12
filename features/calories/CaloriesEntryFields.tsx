import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { MODULE_TILES, SECTION_HUES } from '@/constants/sectionColors';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { PillChip } from '@/core/ui/PillChip';
import { TextField } from '@/core/ui/TextField';
import { ValidationError } from '@/core/ui/ValidationError';
import { radius, spacing } from '@/core/theme/designTokens';
import { QuantityScalerControl } from './QuantityScalerControl';
import type { PortionUnit } from './portionScaler';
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
  quantity?: string;
  portionUnit?: PortionUnit;
  isScalingActive?: boolean;
  onQuantityChange?: (value: string) => void;
  onPortionUnitChange?: (unit: PortionUnit) => void;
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
  quantity,
  portionUnit = 'serving',
  isScalingActive = false,
  onQuantityChange,
  onPortionUnitChange,
  onFoodChange,
  onProteinChange,
  onCarbsChange,
  onFatsChange,
  onFiberChange,
  onMealTypeChange,
  footer,
}: CaloriesEntryFieldsProps) {
  const { tokens } = useAppTheme();
  const mintBright = SECTION_HUES.calories.bright;
  const mintLip = SECTION_HUES.calories.lip;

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

      {quantity !== undefined && onQuantityChange && onPortionUnitChange ? (
        <QuantityScalerControl
          quantity={quantity}
          unit={portionUnit}
          onQuantityChange={onQuantityChange}
          onUnitChange={onPortionUnitChange}
          isScalingActive={isScalingActive}
        />
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        <View className="min-w-[155px] grow basis-[45%]">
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
            accentColor={mintBright}
            lipColor={mintLip}
          />
        </View>
        <View className="min-w-[155px] grow basis-[45%]">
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
            accentColor={mintBright}
            lipColor={mintLip}
          />
        </View>
        <View className="min-w-[155px] grow basis-[45%]">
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
            accentColor={mintBright}
            lipColor={mintLip}
          />
        </View>
        <View className="min-w-[155px] grow basis-[45%]">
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
            accentColor={mintBright}
            lipColor={mintLip}
          />
        </View>
      </View>

      <View
        style={[
          styles.kcalSummary,
          {
            backgroundColor: MODULE_TILES.nutrition.tile,
          },
        ]}
      >
        <View style={styles.kcalSummaryLeft}>
          <Text variant="label" style={{ color: MODULE_TILES.nutrition.ink, opacity: 0.78 }}>
            Calories (kcal)
          </Text>
          <Text variant="caption" style={{ color: MODULE_TILES.nutrition.ink, opacity: 0.85 }}>
            P {protein || '0'}g · C {carbs || '0'}g · F {fats || '0'}g
            {fiber && fiber !== '0' ? ` · Fi ${fiber}g` : ''}
          </Text>
        </View>
        <Text variant="metric" style={[styles.kcalValue, { color: MODULE_TILES.nutrition.ink }]}>
          {computedKcal > 0 ? computedKcal : 0}
        </Text>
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

const styles = StyleSheet.create({
  kcalSummary: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  kcalSummaryLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  kcalValue: {
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
});
