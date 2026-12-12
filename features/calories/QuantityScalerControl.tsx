import { Pressable, View } from 'react-native';
import { MODULE_TILES, SECTION_HUES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { Text } from '@/core/ui/Text';
import { parseNumericInput } from '@/lib/numericInput';
import { getPortionUnitConfig, PORTION_UNITS, type PortionUnit } from './portionScaler';

type Props = {
  quantity: string;
  unit: PortionUnit;
  onQuantityChange: (nextQuantity: string) => void;
  onUnitChange: (nextUnit: PortionUnit) => void;
  /** True when live scaling is active (base macros/calories are present). */
  isScalingActive?: boolean;
};

/**
 * Ergonomic quantity & unit control for nutrition entry:
 * - Exact numeric input + unit-dependent +/- steppers (+/-0.5 for servings/cups, +/-10 for g/mL)
 * - Unit selector pills with clear unit suffix
 * - 1-tap preset chips for fast portion adjustments
 */
export function QuantityScalerControl({
  quantity,
  unit,
  onQuantityChange,
  onUnitChange,
  isScalingActive = false,
}: Props) {
  const { tokens } = useAppTheme();
  const unitConfig = getPortionUnitConfig(unit);
  const parsedQty = parseNumericInput(quantity, { allowDecimal: unitConfig.allowDecimal });

  return (
    <View
      className="mb-3 gap-1 rounded-[20px] border p-3"
      style={{
        backgroundColor: tokens.surfaceSunken,
        borderColor: tokens.border,
      }}
    >
      <View className="mb-1 flex-row flex-wrap items-center justify-between gap-2">
        <View className="gap-0.5">
          <Text variant="label" tone="muted">
            Portion &amp; unit
          </Text>
          <Text variant="caption" tone="muted">
            Step ±{unitConfig.step} {unitConfig.shortLabel}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {PORTION_UNITS.map((option) => {
            const selected = option.value === unit;
            return (
              <Pressable
                key={option.value}
                onPress={() => onUnitChange(option.value)}
                accessibilityRole="button"
                accessibilityLabel={`Unit ${option.label}`}
                accessibilityState={{ selected }}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-3 py-2"
                style={{
                  backgroundColor: selected ? MODULE_TILES.nutrition.tile : tokens.surface,
                  borderColor: selected ? MODULE_TILES.nutrition.onTileFill : tokens.border,
                }}
              >
                <Text
                  variant="caption"
                  className={selected ? 'font-bold' : 'font-semibold'}
                  style={{
                    color: selected ? MODULE_TILES.nutrition.ink : tokens.textMuted,
                  }}
                >
                  {option.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <NumberStepperField
        label="Quantity"
        inputAccessibilityLabel="Portion quantity"
        value={quantity}
        onChange={onQuantityChange}
        min={unitConfig.min}
        max={unitConfig.max}
        step={unitConfig.step}
        allowDecimal={unitConfig.allowDecimal}
        maxDecimals={2}
        unit={unitConfig.shortLabel}
        placeholder={String(unitConfig.defaultQuantity)}
        accentColor={SECTION_HUES.calories.bright}
        lipColor={SECTION_HUES.calories.lip}
        helperText={
          isScalingActive
            ? 'Macros and kcal recalculate live as you adjust quantity.'
            : 'Enter macros or pick a saved food to scale automatically.'
        }
      />

      <View className="flex-row flex-wrap gap-1.5">
        {unitConfig.presets.map((preset) => {
          const isCurrent = parsedQty !== null && Math.abs(parsedQty - preset) < 0.001;
          const presetLabel = unitConfig.allowDecimal
            ? `${preset}×`
            : `${preset} ${unitConfig.shortLabel}`;
          return (
            <Pressable
              key={preset}
              onPress={() => onQuantityChange(String(preset))}
              accessibilityRole="button"
              accessibilityLabel={`Set quantity to ${preset} ${unitConfig.label}`}
              accessibilityState={{ selected: isCurrent }}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-3 py-2"
              style={{
                backgroundColor: isCurrent ? MODULE_TILES.nutrition.tile : tokens.surface,
                borderColor: isCurrent ? MODULE_TILES.nutrition.onTileFill : tokens.border,
              }}
            >
              <Text
                variant="caption"
                className={isCurrent ? 'font-bold tabular-nums' : 'font-semibold tabular-nums'}
                style={{
                  color: isCurrent ? MODULE_TILES.nutrition.ink : tokens.text,
                }}
              >
                {presetLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
