import { parseNumericInput, sanitizeNumericInput } from '@/lib/numericInput';

export type StepperInputOptions = {
  /** Allow decimal values (comma normalized to dot). Default: false. */
  allowDecimal?: boolean;
  /** Maximum fractional digits when `allowDecimal` is true. Default: 2. */
  maxDecimals?: number;
};

/**
 * Sanitize typed/pasted text for a numeric stepper field.
 *
 * - Integer mode (default): text after the first decimal separator is dropped
 *   ("10.5" -> "10", "1,5" -> "1"), thousands-grouped integers ("1,500") keep
 *   their value, and values above `max` clamp to `max`.
 * - Decimal mode (`allowDecimal: true`): accepts `.` or `,` decimal separators
 *   ("1,5" -> "1.5"), preserves partial typing states ("", ".", "12."), caps
 *   fractional digits to `maxDecimals`, and clamps finite values above `max`.
 */
export function sanitizeStepperInput(
  text: string,
  max: number,
  options: StepperInputOptions = {},
): string {
  const { allowDecimal = false, maxDecimals = 2 } = options;
  const trimmed = text.trim();
  if (!allowDecimal) {
    const grouped = /^\d{1,3}(,\d{3})+$/.test(trimmed);
    const whole = grouped ? trimmed.replace(/,/g, '') : trimmed.split(/[.,]/, 1)[0];
    const digits = whole.replace(/\D/g, '');
    if (digits === '') return '';
    const num = Number(digits);
    return num > max ? String(max) : digits;
  }

  // Handle pasted thousands-grouped decimal values like "1,500.5" cleanly.
  const withoutGrouping = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(trimmed)
    ? trimmed.replace(/,/g, '')
    : trimmed;
  let next = sanitizeNumericInput(withoutGrouping, { allowDecimal: true });
  if (next === '') return '';
  const dotIndex = next.indexOf('.');
  if (dotIndex !== -1 && maxDecimals >= 0) {
    next = next.slice(0, dotIndex + 1 + maxDecimals);
  }
  const parsed = parseNumericInput(next, { allowDecimal: true });
  if (parsed !== null && parsed > max) return String(max);
  return next;
}

/**
 * Compute the next stepper string value after applying `delta` (`+step` or
 * `-step`), clamped to `[min, max]` without IEEE-754 floating-point noise.
 */
export function stepStepperValue(
  currentRaw: string,
  delta: number,
  options: { min: number; max: number; allowDecimal?: boolean; maxDecimals?: number },
): string {
  const { min, max, allowDecimal = false, maxDecimals = 2 } = options;
  const parsed = parseNumericInput(currentRaw, { allowDecimal });
  const base = parsed ?? min;
  const clamped = Math.min(max, Math.max(min, base + delta));
  if (!allowDecimal) {
    return String(Math.round(clamped));
  }
  const factor = 10 ** Math.max(0, maxDecimals);
  const rounded = Math.round(clamped * factor) / factor;
  return String(rounded);
}
