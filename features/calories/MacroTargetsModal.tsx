import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { SECTION_COLORS, SECTION_HUES } from '@/constants/sectionColors';
import { Button } from '@/core/ui/Button';
import { Modal } from '@/core/ui/Modal';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { Text } from '@/core/ui/Text';
import type { MacroTargets } from './calories.domain';

type Props = {
  visible: boolean;
  currentTargets: MacroTargets;
  onSave: (targets: MacroTargets) => Promise<void>;
  onClose: () => void;
};

/**
 * Only protein/carbs/fats are editable here: these targets drive the three
 * macro bars, while daily calories stay owned by the goal modal (the
 * `calories` value is carried through unchanged).
 */
const FIELDS: readonly { key: 'protein' | 'carbs' | 'fats'; label: string; unit: string }[] = [
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fats', label: 'Fats', unit: 'g' },
];

/** Editable daily macro targets. Informational planning aid only. */
export function MacroTargetsModal({ visible, currentTargets, onSave, onClose }: Props) {
  const { tokens } = useAppTheme();
  const [values, setValues] = useState<Record<'protein' | 'carbs' | 'fats', string>>({
    protein: String(currentTargets.protein),
    carbs: String(currentTargets.carbs),
    fats: String(currentTargets.fats),
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Synchronous guard prevents a second press before React re-renders.
  const savingRef = useRef(false);

  // Reset the draft when the modal opens, without an effect:
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setValues({
        protein: String(currentTargets.protein),
        carbs: String(currentTargets.carbs),
        fats: String(currentTargets.fats),
      });
      setError(null);
    }
  }

  const handleSave = async () => {
    if (savingRef.current) return;
    // Empty is invalid, not zero: `Number('') === 0` would otherwise pass the
    // non-negative check below, silently save 0, and hide that macro bar.
    if (FIELDS.some(({ key }) => values[key].trim() === '')) {
      setError('Enter a value for every field.');
      return;
    }
    const parsed = FIELDS.map(({ key }) => ({ key, value: Number(values[key]) }));
    if (parsed.some(({ value }) => !Number.isFinite(value) || value < 0)) {
      setError('Enter non-negative numbers for every field.');
      return;
    }
    if (parsed.some(({ value }) => value > 999)) {
      setError('Macro grams must be 999 or less.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        calories: currentTargets.calories,
        protein: Math.round(parsed[0].value),
        carbs: Math.round(parsed[1].value),
        fats: Math.round(parsed[2].value),
      });
      onClose();
    } catch {
      // A failure may occur after the local write, in backup bookkeeping.
      // Never claim that the target definitely was or was not committed.
      setError('Could not finish saving targets. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal title="Daily targets" visible={visible} onClose={saving ? () => undefined : onClose}>
      <Text className="mb-3 text-xs" style={{ color: tokens.textMuted }}>
        Optional per-day protein/carb/fat targets for the macro bars. Informational only.
      </Text>
      <View className="gap-1">
        {FIELDS.map(({ key, label, unit }) => (
          <NumberStepperField
            key={key}
            label={`${label} (${unit})`}
            value={values[key]}
            onChange={(text) => {
              setError(null);
              setValues((current) => ({ ...current, [key]: text }));
            }}
            min={0}
            max={999}
            step={5}
            unit={unit}
            accentColor={SECTION_HUES.calories.bright}
            lipColor={SECTION_HUES.calories.lip}
          />
        ))}
      </View>
      {error ? (
        <Text className="mt-2 text-xs" style={{ color: tokens.dangerText }}>
          {error}
        </Text>
      ) : null}
      <View className="mt-4 flex-row gap-2">
        <View className="flex-1">
          <Button label="Cancel" variant="ghost" disabled={saving} onPress={onClose} />
        </View>
        <View className="flex-1">
          <Button
            label="Save targets"
            color={SECTION_COLORS.calories}
            loading={saving}
            onPress={() => void handleSave()}
          />
        </View>
      </View>
    </Modal>
  );
}
