import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumericInput, sanitizeNumericInput } from '@/lib/numericInput';
import {
  assertCalorieEntryWrite,
  assertExerciseProgressionWrite,
  assertHabitWrite,
  assertSetPrescriptionWrite,
  assertTodoPartialUpdate,
  assertTodoWrite,
  validateCalorieComputedKcal,
  validateCalorieEntry,
  validateCalorieGoal,
  validateConsumedDateKey,
  validatePomodoroSettings,
  validateSetTiming,
} from '@/lib/validation';

describe('lib/numericInput sanitization and submit-time parsing', () => {
  it('keeps digits only in integer mode and normalizes locale commas in decimal mode', () => {
    assert.equal(sanitizeNumericInput('12a.5b'), '125');
    assert.equal(sanitizeNumericInput('12,5', { allowDecimal: true }), '12.5');
    assert.equal(sanitizeNumericInput('1,234.56', { allowDecimal: true }), '1234.56');
    assert.equal(sanitizeNumericInput('12.3.4', { allowDecimal: true }), '12.34');
    assert.equal(sanitizeNumericInput('12.', { allowDecimal: true }), '12.');
    assert.equal(sanitizeNumericInput('.', { allowDecimal: true }), '.');
  });

  it('distinguishes blank (null) from zero and rejects non-finite/fractional integers', () => {
    assert.equal(parseNumericInput(''), null);
    assert.equal(parseNumericInput('   '), null);
    assert.equal(parseNumericInput('0'), 0);
    assert.equal(parseNumericInput('42'), 42);
    assert.equal(parseNumericInput('12.5'), null);
    assert.equal(parseNumericInput('12.5', { allowDecimal: true }), 12.5);
    assert.equal(parseNumericInput('12,5', { allowDecimal: true }), 12.5);
    assert.equal(parseNumericInput('Infinity', { allowDecimal: true }), null);
    assert.equal(parseNumericInput('abc'), null);
  });
});

describe('lib/validation domain write guards', () => {
  it('enforces todo write and partial-update contracts', () => {
    assert.doesNotThrow(() =>
      assertTodoWrite({ title: 'Ship tests', notes: 'fast', dueDate: '2026-04-01' }),
    );
    assert.throws(() => assertTodoWrite({ title: '   ' }), /required/i);
    assert.throws(() => assertTodoWrite({ title: 'a'.repeat(201) }), /200/);
    assert.throws(() => assertTodoWrite({ title: 'ok', notes: 'x'.repeat(501) }), /500/);
    assert.throws(
      () => assertTodoWrite({ title: 'ok', dueDate: '2026-02-30' }),
      /valid YYYY-MM-DD/,
    );

    assert.doesNotThrow(() => assertTodoPartialUpdate({ dueDate: null }));
    assert.throws(() => assertTodoPartialUpdate({ title: '' }), /required/i);
  });

  it('enforces habit write bounds and non-empty weekdays', () => {
    assert.doesNotThrow(() => assertHabitWrite({ name: 'Read', targetPerDay: 1, weekdays: [1] }));
    assert.throws(() => assertHabitWrite({ name: ' ', targetPerDay: 1 }), /required/i);
    assert.throws(() => assertHabitWrite({ name: 'Read', targetPerDay: 0 }), /at least 1/);
    assert.throws(() => assertHabitWrite({ name: 'Read', targetPerDay: 100 }), /exceed 99/);
    assert.throws(() => assertHabitWrite({ name: 'Read', targetPerDay: 1.5 }), /at least 1/);
    assert.throws(
      () => assertHabitWrite({ name: 'Read', targetPerDay: 1, weekdays: [] }),
      /at least one day/i,
    );
  });

  it('rejects future/invalid consumed dates, empty calorie goals, and invalid macro/kcal combos', () => {
    assert.equal(validateConsumedDateKey('2026-04-10', '2026-04-10'), null);
    assert.equal(validateConsumedDateKey('2026-04-09', '2026-04-10'), null);
    assert.match(validateConsumedDateKey('2026-04-11', '2026-04-10') ?? '', /today or a past/);
    assert.match(validateConsumedDateKey('2026-02-30', '2026-04-10') ?? '', /valid calendar date/);

    assert.equal(validateCalorieComputedKcal(500), null);
    assert.match(validateCalorieComputedKcal(0) ?? '', /greater than zero/);
    assert.match(validateCalorieComputedKcal(-10) ?? '', /negative/);
    assert.match(validateCalorieComputedKcal(10000) ?? '', /9999/);
    assert.match(validateCalorieComputedKcal(120.5) ?? '', /whole number/);

    assert.equal(validateCalorieEntry('Oats', '10', '40', '5', '6'), null);
    assert.match(validateCalorieEntry('Oats', '10.5', '40', '5', '6') ?? '', /whole number/);
    assert.match(validateCalorieEntry('Oats', '1000', '40', '5', '6') ?? '', /max 999g/);

    assert.doesNotThrow(() =>
      assertCalorieEntryWrite({
        foodName: 'Eggs',
        protein: 12,
        carbs: 1,
        fats: 10,
        fiber: 0,
        calories: 142,
        mealType: 'breakfast',
      }),
    );
    assert.throws(
      () =>
        assertCalorieEntryWrite({
          foodName: 'Eggs',
          protein: 12,
          carbs: 1,
          fats: 10,
          fiber: 0,
          calories: 142,
          mealType: 'brunch',
        }),
      /supported meal type/i,
    );

    assert.equal(validateCalorieGoal('2000', '0', '200', '65'), null);
    assert.match(validateCalorieGoal('', '150', '200', '65') ?? '', /every goal field/i);
    assert.match(validateCalorieGoal('2000', '', '200', '65') ?? '', /every goal field/i);
    assert.match(validateCalorieGoal('499', '150', '200', '65') ?? '', /at least 500/);
    assert.match(validateCalorieGoal('6001', '150', '200', '65') ?? '', /exceed 6000/);
  });

  it('enforces set/exercise prescription bounds while preserving legacy reversed-range editability', () => {
    assert.equal(validateSetTiming(30, 0), null);
    assert.match(validateSetTiming(4, 30) ?? '', /at least 5/);
    assert.match(validateSetTiming(30, -1) ?? '', /negative/);

    assert.throws(
      () => assertSetPrescriptionWrite({ targetRepsMin: 12, targetRepsMax: 8 }),
      /cannot exceed maximum/i,
    );
    assert.doesNotThrow(() =>
      assertSetPrescriptionWrite(
        { targetRepsMin: 12, targetRepsMax: 8, targetLoad: 60 },
        { storedRepRange: { min: 12, max: 8 }, repRangeEdited: false },
      ),
    );
    assert.throws(
      () =>
        assertSetPrescriptionWrite(
          { targetRepsMin: 12, targetRepsMax: 8 },
          { storedRepRange: { min: 12, max: 8 }, repRangeEdited: true },
        ),
      /cannot exceed maximum/i,
    );

    assert.throws(
      () => assertExerciseProgressionWrite({ progressionMode: 'exponential' }),
      /Manual, Linear, or Double/,
    );
    assert.doesNotThrow(() =>
      assertExerciseProgressionWrite({ progressionIncrement: 2.5 }, { min: 12, max: 8 }),
    );
    assert.throws(
      () => assertExerciseProgressionWrite({ progressionMinReps: 10 }, { min: 12, max: 8 }),
      /cannot exceed maximum/i,
    );
  });

  it('validates pomodoro timer settings bounds and integer requirement', () => {
    assert.equal(validatePomodoroSettings('25', '5', '15', '4'), null);
    assert.match(validatePomodoroSettings('0', '5', '15', '4') ?? '', /at least 1/);
    assert.match(validatePomodoroSettings('25', '5', '15', '1') ?? '', /at least 2/);
    assert.match(validatePomodoroSettings('25.5', '5', '15', '4') ?? '', /whole numbers/);
  });
});
