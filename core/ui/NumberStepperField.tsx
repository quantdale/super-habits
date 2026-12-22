import { Text } from '@/core/ui/Text';
import { TextInput, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Pressable3D } from '@/core/ui/Pressable3D';
import { sanitizeStepperInput, stepStepperValue } from '@/core/ui/stepperInput';
import { parseNumericInput } from '@/lib/numericInput';
import { radius, spacing, typography } from '@/core/theme/designTokens';

/** Ink glyph on a section-bright face (§5.1 "ink `#10131A` on bright"). */
const INK = '#10131A';

export type NumberStepperFieldProps = {
  label: string;
  inputAccessibilityLabel?: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  /** Increment/decrement step size. Default: 1. */
  step?: number;
  /** Allow decimal entry (comma normalized to dot). Default: false. */
  allowDecimal?: boolean;
  /** Max decimal places when `allowDecimal` is true. Default: 2. */
  maxDecimals?: number;
  /** Optional unit suffix rendered inside the input frame (e.g. "kcal", "g", "servings", "kg"). */
  unit?: string;
  placeholder?: string;
  /** Inline validation error message. */
  error?: string | null;
  /** Optional helper copy shown below the control when `error` is absent. */
  helperText?: string | null;
  /** Section bright for the round +/- faces (§6); defaults to brand bright. */
  accentColor?: string;
  /** Lip slab under each +/- face — the section solid (§5.1); defaults to the brand lip. */
  lipColor?: string;
};

/**
 * NumberStepperField — shared accessible numeric quantity stepper: a sunken
 * input (with optional unit suffix) flanked by two 40px round Pressable3D +/-
 * controls (2px lip, 44pt hit via slop). Supports integer and decimal entry
 * (with comma normalization), custom step sizes, inline validation/helper text,
 * and keyboard/screen-reader accessibility.
 */
export function NumberStepperField({
  label,
  inputAccessibilityLabel,
  value,
  onChange,
  min = 1,
  max = 999,
  step = 1,
  allowDecimal = false,
  maxDecimals = 2,
  unit,
  placeholder = '1',
  error,
  helperText,
  accentColor,
  lipColor,
}: NumberStepperFieldProps) {
  const { tokens } = useAppTheme();
  const parsedNow = parseNumericInput(value, { allowDecimal });
  const handleChangeText = (nextValue: string) => {
    onChange(sanitizeStepperInput(nextValue, max, { allowDecimal, maxDecimals }));
  };

  const handleMinus = () => {
    onChange(stepStepperValue(value, -step, { min, max, allowDecimal, maxDecimals }));
  };

  const handlePlus = () => {
    onChange(stepStepperValue(value, step, { min, max, allowDecimal, maxDecimals }));
  };

  const atMin = parsedNow !== null && parsedNow <= min;
  const atMax = parsedNow !== null && parsedNow >= max;
  const labelWithUnit =
    unit && !label.toLowerCase().includes(`(${unit.toLowerCase()})`) ? `${label} (${unit})` : label;

  return (
    <View className="mb-3">
      <Text variant="label" tone="muted" style={{ marginBottom: spacing.xs + 2 }}>
        {label}
      </Text>
      <View
        className="flex-row items-center"
        style={{ gap: spacing.sm }}
        accessibilityRole="adjustable"
        accessibilityLabel={labelWithUnit}
        accessibilityValue={{
          min,
          max,
          now: parsedNow ?? undefined,
          text: unit && value ? `${value} ${unit}` : value || undefined,
        }}
      >
        <Pressable3D
          lip={2}
          faceColor={accentColor ?? tokens.primaryBright}
          lipColor={lipColor ?? tokens.buttonLip}
          radius={radius.full}
          style={{ width: 40, height: 40, opacity: atMin ? 0.55 : 1 }}
          // Native faces do not grow by themselves; without this the content has no height.
          faceStyle={{ flexGrow: 1 }}
          contentStyle={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
          onPress={handleMinus}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
        >
          <Text variant="titleMd" style={{ color: INK }}>
            −
          </Text>
        </Pressable3D>
        <View
          className="flex-1 flex-row items-center"
          style={{
            height: 48,
            minWidth: 0,
            borderRadius: radius.sm,
            borderWidth: 2,
            borderColor: error ? tokens.dangerBorder : tokens.border,
            backgroundColor: tokens.surfaceSunken,
            paddingHorizontal: spacing.sm,
          }}
        >
          <TextInput
            className="flex-1 py-2 text-center"
            accessibilityLabel={inputAccessibilityLabel ?? labelWithUnit}
            style={{
              height: 44,
              // A web `<input>` is a replaced element, so `min-width: auto`
              // resolves to its ~250px intrinsic width and a `flex-1` field
              // REFUSES to shrink inside a narrow row. `minWidth: 0` lets
              // flex shrink apply so the field fits whatever column it is given.
              minWidth: 0,
              fontSize: typography.bodyLg.fontSize,
              color: tokens.text,
            }}
            value={value}
            onChangeText={handleChangeText}
            placeholder={placeholder}
            placeholderTextColor={tokens.textSubtle}
            keyboardType={allowDecimal ? 'decimal-pad' : 'numeric'}
          />
          {unit ? (
            <Text
              variant="caption"
              tone="muted"
              style={{ marginLeft: spacing.xs, fontWeight: '700' }}
            >
              {unit}
            </Text>
          ) : null}
        </View>
        <Pressable3D
          lip={2}
          faceColor={accentColor ?? tokens.primaryBright}
          lipColor={lipColor ?? tokens.buttonLip}
          radius={radius.full}
          style={{ width: 40, height: 40, opacity: atMax ? 0.55 : 1 }}
          faceStyle={{ flexGrow: 1 }}
          contentStyle={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
          onPress={handlePlus}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
        >
          <Text variant="titleMd" style={{ color: INK }}>
            +
          </Text>
        </Pressable3D>
      </View>
      {error ? (
        <Text
          variant="caption"
          accessibilityRole="alert"
          style={{ color: tokens.dangerText, marginTop: spacing.xs }}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
