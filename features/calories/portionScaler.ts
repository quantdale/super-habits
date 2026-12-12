export type PortionUnit = 'serving' | 'cup' | 'g' | 'ml';

export type PortionUnitConfig = {
  value: PortionUnit;
  label: string;
  shortLabel: string;
  step: number;
  defaultQuantity: number;
  min: number;
  max: number;
  allowDecimal: boolean;
  presets: readonly number[];
};

export const PORTION_UNITS: readonly PortionUnitConfig[] = [
  {
    value: 'serving',
    label: 'servings',
    shortLabel: 'servings',
    step: 0.5,
    defaultQuantity: 1,
    min: 0.25,
    max: 20,
    allowDecimal: true,
    presets: [0.5, 1, 1.5, 2],
  },
  {
    value: 'cup',
    label: 'cups',
    shortLabel: 'cups',
    step: 0.5,
    defaultQuantity: 1,
    min: 0.25,
    max: 20,
    allowDecimal: true,
    presets: [0.5, 1, 1.5, 2],
  },
  {
    value: 'g',
    label: 'g',
    shortLabel: 'g',
    step: 10,
    defaultQuantity: 100,
    min: 10,
    max: 2000,
    allowDecimal: false,
    presets: [50, 100, 150, 200],
  },
  {
    value: 'ml',
    label: 'mL',
    shortLabel: 'mL',
    step: 10,
    defaultQuantity: 100,
    min: 10,
    max: 2000,
    allowDecimal: false,
    presets: [100, 150, 200, 250],
  },
] as const;

export function getPortionUnitConfig(unit: PortionUnit): PortionUnitConfig {
  return PORTION_UNITS.find((u) => u.value === unit) ?? PORTION_UNITS[0];
}

export type BaseNutritionSnapshot = {
  baseQuantity: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  calories: number | null;
};

function formatScaledMacro(value: number, allowFractional: boolean): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (allowFractional) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }
  return String(Math.round(value));
}

export function scaleNutritionByQuantity(
  base: BaseNutritionSnapshot,
  nextQuantity: number,
  allowFractional: boolean,
): {
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  calories: number | null;
} {
  const safeBase = base.baseQuantity > 0 ? base.baseQuantity : 1;
  const ratio = nextQuantity > 0 ? nextQuantity / safeBase : 0;

  const nextProtein = Math.min(999, Math.max(0, base.protein * ratio));
  const nextCarbs = Math.min(999, Math.max(0, base.carbs * ratio));
  const nextFats = Math.min(999, Math.max(0, base.fats * ratio));
  const nextFiber = Math.min(999, Math.max(0, base.fiber * ratio));
  const nextCalories =
    base.calories !== null ? Math.min(9999, Math.max(0, Math.round(base.calories * ratio))) : null;

  return {
    protein: formatScaledMacro(nextProtein, allowFractional),
    carbs: formatScaledMacro(nextCarbs, allowFractional),
    fats: formatScaledMacro(nextFats, allowFractional),
    fiber: formatScaledMacro(nextFiber, allowFractional),
    calories: nextCalories,
  };
}
