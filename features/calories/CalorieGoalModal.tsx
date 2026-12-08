import { Text } from '@/core/ui/Text';
import { useState } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Modal } from '@/core/ui/Modal';
import { Button } from '@/core/ui/Button';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { ValidationError } from '@/core/ui/ValidationError';
import { validateCalorieGoal } from '@/lib/validation';
import type { CalorieGoal } from '@/features/calories/types';
import { SECTION_COLORS, SECTION_HUES } from '@/constants/sectionColors';

type Props = {
  visible: boolean;
  currentGoal: CalorieGoal;
  onSave: (goal: CalorieGoal) => void | Promise<void>;
  onClose: () => void;
};

export function CalorieGoalModal({ visible, currentGoal, onSave, onClose }: Props) {
  const { tokens } = useAppTheme();
  const [calories, setCalories] = useState(String(currentGoal.calories));
  const [protein, setProtein] = useState(String(currentGoal.protein));
  const [carbs, setCarbs] = useState(String(currentGoal.carbs));
  const [fats, setFats] = useState(String(currentGoal.fats));
  const [goalError, setGoalError] = useState<string | null>(null);

  // Re-seed the form from the latest goal each time the modal opens, without
  // an effect: https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCalories(String(currentGoal.calories));
      setProtein(String(currentGoal.protein));
      setCarbs(String(currentGoal.carbs));
      setFats(String(currentGoal.fats));
      setGoalError(null);
    }
  }

  const handleSave = async () => {
    const err = validateCalorieGoal(calories, protein, carbs, fats);
    if (err) {
      setGoalError(err);
      return;
    }
    setGoalError(null);
    try {
      await onSave({
        calories: Number(calories.trim()),
        protein: Number(protein.trim()),
        carbs: Number(carbs.trim()),
        fats: Number(fats.trim()),
      });
    } catch (error) {
      // The modal only closes on a real save: a rejected write stays visible
      // here instead of closing as if it saved.
      setGoalError(error instanceof Error ? error.message : 'Could not save the daily goals.');
      return;
    }
    onClose();
  };

  return (
    <Modal title="Daily goals" visible={visible} onClose={onClose} scroll>
      <Text className="mb-6 text-sm" style={{ color: tokens.textMuted }}>
        Set your daily calorie and macro targets.
      </Text>
      <NumberStepperField
        label="Calories (kcal)"
        value={calories}
        onChange={(v) => {
          setGoalError(null);
          setCalories(v);
        }}
        min={500}
        max={6000}
        step={50}
        unit="kcal"
        accentColor={SECTION_HUES.calories.bright}
        lipColor={SECTION_HUES.calories.lip}
      />
      <NumberStepperField
        label="Protein (g)"
        value={protein}
        onChange={(v) => {
          setGoalError(null);
          setProtein(v);
        }}
        min={0}
        max={999}
        step={5}
        unit="g"
        accentColor={SECTION_HUES.calories.bright}
        lipColor={SECTION_HUES.calories.lip}
      />
      <NumberStepperField
        label="Carbs (g)"
        value={carbs}
        onChange={(v) => {
          setGoalError(null);
          setCarbs(v);
        }}
        min={0}
        max={999}
        step={5}
        unit="g"
        accentColor={SECTION_HUES.calories.bright}
        lipColor={SECTION_HUES.calories.lip}
      />
      <NumberStepperField
        label="Fats (g)"
        value={fats}
        onChange={(v) => {
          setGoalError(null);
          setFats(v);
        }}
        min={0}
        max={999}
        step={5}
        unit="g"
        accentColor={SECTION_HUES.calories.bright}
        lipColor={SECTION_HUES.calories.lip}
      />
      <ValidationError message={goalError} />
      <View className="gap-3 mt-6">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button label="Save goals" onPress={handleSave} color={SECTION_COLORS.calories} />
          </View>
          <View className="flex-1">
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => {
                setGoalError(null);
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
