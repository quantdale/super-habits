import { Pressable, StyleSheet, View } from 'react-native';
import { MODULE_TILES, SECTION_HUES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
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
      style={[
        styles.container,
        {
          backgroundColor: tokens.surfaceSunken,
          borderColor: tokens.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleCluster}>
          <Text variant="label" tone="muted">
            Portion &amp; unit
          </Text>
          <Text variant="caption" tone="muted">
            Step ±{unitConfig.step} {unitConfig.shortLabel}
          </Text>
        </View>
        <View style={styles.unitPills}>
          {PORTION_UNITS.map((option) => {
            const selected = option.value === unit;
            return (
              <Pressable
                key={option.value}
                onPress={() => onUnitChange(option.value)}
                accessibilityRole="button"
                accessibilityLabel={`Unit ${option.label}`}
                accessibilityState={{ selected }}
                style={[
                  styles.unitPill,
                  {
                    backgroundColor: selected ? MODULE_TILES.nutrition.tile : tokens.surface,
                    borderColor: selected ? MODULE_TILES.nutrition.onTileFill : tokens.border,
                  },
                ]}
              >
                <Text
                  variant="caption"
                  style={{
                    color: selected ? MODULE_TILES.nutrition.ink : tokens.textMuted,
                    fontWeight: selected ? '700' : '600',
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

      <View style={styles.presetsRow}>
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
              style={[
                styles.presetChip,
                {
                  backgroundColor: isCurrent ? MODULE_TILES.nutrition.tile : tokens.surface,
                  borderColor: isCurrent ? MODULE_TILES.nutrition.onTileFill : tokens.border,
                },
              ]}
            >
              <Text
                variant="caption"
                style={{
                  color: isCurrent ? MODULE_TILES.nutrition.ink : tokens.text,
                  fontWeight: isCurrent ? '700' : '600',
                  fontVariant: ['tabular-nums'],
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

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  titleCluster: {
    gap: 2,
  },
  unitPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  unitPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 30,
    justifyContent: 'center',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 32,
    justifyContent: 'center',
  },
});
