import type { AppSection } from '@/core/providers/navigationContext';

/**
 * Validated interactive assistant card schemas (M4 Amendment C).
 *
 * Covers all 8 required interactive UI primitives with strict runtime
 * validation and zero model-generated HTML/JS:
 *  1. choice (single-choice & multi-choice clickable options)
 *  2. numeric_stepper (quantity + unit using NumberStepperField + live nutrition recompute)
 *  3. date_time (date & time selector)
 *  4. action_preview (editable single-action preview card with Confirm/Cancel)
 *  5. batch_confirmation (grouped multi-action single-confirmation card with per-item status & retry)
 *  6. success_undo (success feedback + safe Undo + deep link)
 *  7. data_summary (local data summary + simple inline progress/bar visualization)
 *  8. clarification (quick-reply chips + free-text fallback)
 */

export type AssistantChoiceOption = {
  id: string;
  label: string;
  description?: string;
  value: string;
};

export type ChoiceCard = {
  type: 'choice';
  id: string;
  title: string;
  subtitle?: string;
  multiSelect: boolean;
  options: AssistantChoiceOption[];
  selectedValues?: string[];
  submitted?: boolean;
};

export type NutritionPerUnitEstimate = {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber?: number;
};

export type NumericStepperCard = {
  type: 'numeric_stepper';
  id: string;
  title: string;
  subtitle?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Optional categorical unit/prep chips (e.g. "1 egg", "100 g", "scrambled"). */
  unitOptions?: { label: string; unit: string; perUnit?: NutritionPerUnitEstimate }[];
  /** When set, card recomputes calories & macros locally and displays an Estimate badge. */
  nutritionEstimate?: {
    foodName: string;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    perUnit: NutritionPerUnitEstimate;
    executionToken: string;
  };
  confirmed?: boolean;
};

export type DateTimeCard = {
  type: 'date_time';
  id: string;
  title: string;
  subtitle?: string;
  dateKey: string;
  timeValue?: string;
  includeTime: boolean;
  submitted?: boolean;
};

export type ProposedMutationKind =
  | 'create_todo'
  | 'complete_todo'
  | 'edit_todo'
  | 'reschedule_todo'
  | 'create_habit'
  | 'log_habit_progress'
  | 'edit_habit_schedule'
  | 'create_workout_routine'
  | 'add_workout_exercises'
  | 'modify_workout_sets'
  | 'start_focus_session'
  | 'log_nutrition_entry'
  | 'create_linked_action';

export type ProposedActionDetailedStatus =
  'succeeded' | 'failed' | 'skipped_duplicate' | 'skipped_stale' | 'resumed_already_done';

export type ProposedActionItem = {
  itemId: string;
  kind: ProposedMutationKind;
  title: string;
  summary: string;
  isEstimate?: boolean;
  /** Editable fields preserved across turns so users never retype context. */
  payload: Record<string, unknown>;
  /** Snapshot of target entity state at preview time for stale-confirmation checks. */
  expectedStateHash?: string;
  status?: 'pending' | 'succeeded' | 'failed' | 'skipped';
  detailedStatus?: ProposedActionDetailedStatus;
  errorMessage?: string;
};

export type ActionPreviewCard = {
  type: 'action_preview';
  id: string;
  executionToken: string;
  title: string;
  subtitle?: string;
  action: ProposedActionItem;
  state: 'pending' | 'confirmed' | 'cancelled' | 'stale' | 'failed';
  statusMessage?: string;
};

export type BatchConfirmationCard = {
  type: 'batch_confirmation';
  id: string;
  executionToken: string;
  title: string;
  subtitle?: string;
  items: ProposedActionItem[];
  state: 'pending' | 'completed' | 'partial_failure' | 'cancelled' | 'stale';
  statusMessage?: string;
};

export type WorkoutSetSnapshot = {
  id: string;
  setNumber: number;
  activeSeconds: number;
  restSeconds: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetLoad: number | null;
  targetDurationSeconds: number | null;
  targetDistance: number | null;
  targetPace: number | null;
  deletedAt: string | null;
  updatedAt: string;
};

export type UndoDescriptor =
  | {
      kind: 'delete_todo';
      todoId: string;
      expectedUpdatedAt?: string;
      expectedTitle?: string;
      expectedNotes?: string | null;
      expectedDueDate?: string | null;
      expectedPriority?: string;
      expectedCompleted?: 0 | 1;
    }
  | {
      kind: 'uncomplete_todo';
      todoId: string;
      expectedUpdatedAt?: string;
      expectedTitle?: string;
      expectedNotes?: string | null;
      expectedDueDate?: string | null;
      expectedPriority?: string;
      expectedCompleted?: 0 | 1;
    }
  | {
      kind: 'reverse_habit_increment';
      habitId: string;
      dateKey: string;
      delta: number;
      expectedCount?: number;
      expectedHabitUpdatedAt?: string;
      expectedCompletionUpdatedAt?: string | null;
    }
  | {
      kind: 'delete_calorie_entry';
      entryId: string;
      expectedUpdatedAt?: string;
      expectedFoodName?: string;
      expectedCalories?: number;
      expectedProtein?: number;
      expectedCarbs?: number;
      expectedFats?: number;
      expectedFiber?: number;
      expectedMealType?: string;
      expectedConsumedOn?: string;
    }
  | {
      kind: 'restore_workout_sets';
      exerciseId: string;
      beforeSets: WorkoutSetSnapshot[];
      afterSets: WorkoutSetSnapshot[];
      expectedExerciseUpdatedAt?: string;
    };

export type SuccessUndoCard = {
  type: 'success_undo';
  id: string;
  title: string;
  summary: string;
  section?: AppSection;
  deepLinkLabel?: string;
  undo?: UndoDescriptor;
  undone?: boolean;
};

export type DataSummaryMetric = {
  label: string;
  valueText: string;
  /** Optional 0..1 fill ratio for inline bar visualization. */
  ratio?: number;
};

export type DataSummaryCard = {
  type: 'data_summary';
  id: string;
  title: string;
  subtitle?: string;
  section?: AppSection;
  metrics: DataSummaryMetric[];
};

export type ClarificationCard = {
  type: 'clarification';
  id: string;
  prompt: string;
  quickReplies: string[];
  allowFreeText: boolean;
};

export type AssistantCard =
  | ChoiceCard
  | NumericStepperCard
  | DateTimeCard
  | ActionPreviewCard
  | BatchConfirmationCard
  | SuccessUndoCard
  | DataSummaryCard
  | ClarificationCard;

const VALID_CARD_TYPES = new Set<AssistantCard['type']>([
  'choice',
  'numeric_stepper',
  'date_time',
  'action_preview',
  'batch_confirmation',
  'success_undo',
  'data_summary',
  'clarification',
]);

const VALID_MUTATION_KINDS = new Set<ProposedMutationKind>([
  'create_todo',
  'complete_todo',
  'edit_todo',
  'reschedule_todo',
  'create_habit',
  'log_habit_progress',
  'edit_habit_schedule',
  'create_workout_routine',
  'add_workout_exercises',
  'modify_workout_sets',
  'start_focus_session',
  'log_nutrition_entry',
  'create_linked_action',
]);

const VALID_ACTION_PREVIEW_STATES = new Set<ActionPreviewCard['state']>([
  'pending',
  'confirmed',
  'cancelled',
  'stale',
  'failed',
]);

const VALID_BATCH_STATES = new Set<BatchConfirmationCard['state']>([
  'pending',
  'completed',
  'partial_failure',
  'cancelled',
  'stale',
]);

const VALID_MEAL_TYPES = new Set(['breakfast', 'lunch', 'dinner', 'snack']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isValidNutritionPerUnitEstimate(value: unknown): value is NutritionPerUnitEstimate {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.calories === 'number' &&
    Number.isFinite(value.calories) &&
    typeof value.protein === 'number' &&
    Number.isFinite(value.protein) &&
    typeof value.carbs === 'number' &&
    Number.isFinite(value.carbs) &&
    typeof value.fats === 'number' &&
    Number.isFinite(value.fats) &&
    (value.fiber === undefined || (typeof value.fiber === 'number' && Number.isFinite(value.fiber)))
  );
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function isValidProposedActionItem(value: unknown): value is ProposedActionItem {
  if (!isPlainRecord(value)) return false;
  return (
    typeof value.itemId === 'string' &&
    value.itemId.length > 0 &&
    typeof value.kind === 'string' &&
    VALID_MUTATION_KINDS.has(value.kind as ProposedMutationKind) &&
    typeof value.title === 'string' &&
    typeof value.summary === 'string' &&
    isPlainRecord(value.payload) &&
    isOptionalString(value.errorMessage) &&
    isOptionalString(value.status) &&
    isOptionalString(value.detailedStatus) &&
    (value.isEstimate === undefined || typeof value.isEstimate === 'boolean')
  );
}

export function parseValidatedCardsJson(cardsJson: string | null | undefined): AssistantCard[] {
  if (!cardsJson) return [];
  try {
    const parsed: unknown = JSON.parse(cardsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidAssistantCard);
  } catch {
    return [];
  }
}

export function isValidAssistantCard(value: unknown): value is AssistantCard {
  if (!isPlainRecord(value)) return false;
  const obj = value;
  if (typeof obj.id !== 'string' || !obj.id) return false;
  if (typeof obj.type !== 'string' || !VALID_CARD_TYPES.has(obj.type as AssistantCard['type'])) {
    return false;
  }
  switch (obj.type) {
    case 'choice':
      return (
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        typeof obj.multiSelect === 'boolean' &&
        (obj.selectedValues === undefined ||
          (Array.isArray(obj.selectedValues) &&
            obj.selectedValues.every((v) => typeof v === 'string'))) &&
        (obj.submitted === undefined || typeof obj.submitted === 'boolean') &&
        Array.isArray(obj.options) &&
        obj.options.every(
          (o) =>
            isPlainRecord(o) &&
            typeof o.id === 'string' &&
            typeof o.label === 'string' &&
            typeof o.value === 'string' &&
            isOptionalString(o.description),
        )
      );
    case 'numeric_stepper': {
      const baseOk =
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        typeof obj.value === 'number' &&
        Number.isFinite(obj.value) &&
        typeof obj.min === 'number' &&
        Number.isFinite(obj.min) &&
        typeof obj.max === 'number' &&
        Number.isFinite(obj.max) &&
        typeof obj.step === 'number' &&
        Number.isFinite(obj.step) &&
        typeof obj.unit === 'string' &&
        (obj.confirmed === undefined || typeof obj.confirmed === 'boolean');
      if (!baseOk) return false;
      if (obj.unitOptions !== undefined) {
        if (
          !Array.isArray(obj.unitOptions) ||
          !obj.unitOptions.every(
            (opt) =>
              isPlainRecord(opt) &&
              typeof opt.label === 'string' &&
              typeof opt.unit === 'string' &&
              (opt.perUnit === undefined || isValidNutritionPerUnitEstimate(opt.perUnit)),
          )
        ) {
          return false;
        }
      }
      if (obj.nutritionEstimate !== undefined) {
        if (!isPlainRecord(obj.nutritionEstimate)) return false;
        const est = obj.nutritionEstimate;
        if (
          typeof est.foodName !== 'string' ||
          typeof est.mealType !== 'string' ||
          !VALID_MEAL_TYPES.has(est.mealType) ||
          !isValidNutritionPerUnitEstimate(est.perUnit) ||
          typeof est.executionToken !== 'string' ||
          est.executionToken.length === 0
        ) {
          return false;
        }
      }
      return true;
    }
    case 'date_time':
      return (
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        typeof obj.dateKey === 'string' &&
        isOptionalString(obj.timeValue) &&
        typeof obj.includeTime === 'boolean' &&
        (obj.submitted === undefined || typeof obj.submitted === 'boolean')
      );
    case 'action_preview':
      return (
        typeof obj.executionToken === 'string' &&
        obj.executionToken.length > 0 &&
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        isOptionalString(obj.statusMessage) &&
        isValidProposedActionItem(obj.action) &&
        typeof obj.state === 'string' &&
        VALID_ACTION_PREVIEW_STATES.has(obj.state as ActionPreviewCard['state'])
      );
    case 'batch_confirmation':
      return (
        typeof obj.executionToken === 'string' &&
        obj.executionToken.length > 0 &&
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        isOptionalString(obj.statusMessage) &&
        Array.isArray(obj.items) &&
        obj.items.every(isValidProposedActionItem) &&
        typeof obj.state === 'string' &&
        VALID_BATCH_STATES.has(obj.state as BatchConfirmationCard['state'])
      );
    case 'success_undo':
      return (
        typeof obj.title === 'string' &&
        typeof obj.summary === 'string' &&
        (obj.undone === undefined || typeof obj.undone === 'boolean') &&
        (obj.undo === undefined || (isPlainRecord(obj.undo) && typeof obj.undo.kind === 'string'))
      );
    case 'data_summary':
      return (
        typeof obj.title === 'string' &&
        isOptionalString(obj.subtitle) &&
        Array.isArray(obj.metrics) &&
        obj.metrics.every(
          (m) => isPlainRecord(m) && typeof m.label === 'string' && typeof m.valueText === 'string',
        )
      );
    case 'clarification':
      return (
        typeof obj.prompt === 'string' &&
        Array.isArray(obj.quickReplies) &&
        obj.quickReplies.every((q) => typeof q === 'string')
      );
    default:
      return false;
  }
}

export function recomputeNutritionTotals(
  perUnit: NutritionPerUnitEstimate,
  quantity: number,
): { calories: number; protein: number; carbs: number; fats: number; fiber: number } {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  return {
    calories: Math.round(perUnit.calories * safeQty),
    protein: Math.round(perUnit.protein * safeQty * 10) / 10,
    carbs: Math.round(perUnit.carbs * safeQty * 10) / 10,
    fats: Math.round(perUnit.fats * safeQty * 10) / 10,
    fiber: Math.round((perUnit.fiber ?? 0) * safeQty * 10) / 10,
  };
}

const GRAM_OR_ML_UNITS = new Set([
  'g',
  'gram',
  'grams',
  'ml',
  'milliliter',
  'milliliters',
  'millilitre',
  'millilitres',
]);

const OUNCE_UNITS = new Set(['oz', 'ounce', 'ounces', 'fl oz', 'fluid ounce', 'fluid ounces']);

const KILOGRAM_OR_LITER_UNITS = new Set([
  'kg',
  'kilogram',
  'kilograms',
  'l',
  'liter',
  'liters',
  'litre',
  'litres',
]);

export function resolveNutritionStepperBounds(
  unit: string,
  initialValue: number,
): { min: number; max: number; step: number } {
  const normalizedUnit = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  const safeInitial = Number.isFinite(initialValue) && initialValue > 0 ? initialValue : 1;

  let baseMin = 0.5;
  let step = 0.5;
  let unitMax = 50;

  if (GRAM_OR_ML_UNITS.has(normalizedUnit)) {
    baseMin = 1;
    step = 10;
    unitMax = 5000;
  } else if (OUNCE_UNITS.has(normalizedUnit)) {
    baseMin = 0.5;
    step = 1;
    unitMax = 200;
  } else if (KILOGRAM_OR_LITER_UNITS.has(normalizedUnit)) {
    baseMin = 0.1;
    step = 0.25;
    unitMax = 20;
  }

  const min = safeInitial < baseMin ? safeInitial : baseMin;
  const max = Math.max(unitMax, Math.ceil(safeInitial * 2));
  return { min, max, step };
}

export type CardBatchExecutionOutcomeLike = {
  itemId: string;
  status: 'succeeded' | 'failed' | 'skipped';
  detailedStatus: ProposedActionDetailedStatus;
  errorMessage?: string;
};

export type CardBatchExecutionResultLike = {
  status: 'completed' | 'partial_failure' | 'failed' | 'already_executed' | 'stale';
  priorStatus?: 'completed' | 'partial_failure' | 'failed';
  outcomes?: CardBatchExecutionOutcomeLike[];
  summary: string;
};

/**
 * Maps an `executeConfirmedBatch` outcome onto an `ActionPreviewCard` so
 * reload/double-confirm recovery never marks a previously completed action as failed.
 */
export function applyActionPreviewExecutionResult(
  card: ActionPreviewCard,
  updatedAction: ProposedActionItem,
  res: CardBatchExecutionResultLike,
): ActionPreviewCard {
  const nextState: ActionPreviewCard['state'] =
    res.status === 'completed' ||
    (res.status === 'already_executed' && res.priorStatus === 'completed')
      ? 'confirmed'
      : res.status === 'stale'
        ? 'stale'
        : res.status === 'already_executed' && !res.priorStatus
          ? card.state
          : 'failed';
  return {
    ...card,
    action: updatedAction,
    state: nextState,
    statusMessage: res.summary,
  };
}

/**
 * Maps an `executeConfirmedBatch` outcome onto a `BatchConfirmationCard` so
 * reload recovery preserves `completed` vs `partial_failure` (keeping Retry available).
 */
export function applyBatchConfirmationExecutionResult(
  card: BatchConfirmationCard,
  res: CardBatchExecutionResultLike,
): BatchConfirmationCard {
  const hasRealPriorOutcomes =
    res.status === 'already_executed' &&
    Boolean(res.priorStatus) &&
    Array.isArray(res.outcomes) &&
    res.outcomes.some((o) => o.detailedStatus !== 'skipped_duplicate');
  const outcomeMap =
    res.status === 'completed' ||
    res.status === 'partial_failure' ||
    res.status === 'failed' ||
    hasRealPriorOutcomes
      ? new Map((res.outcomes ?? []).map((o) => [o.itemId, o]))
      : null;
  const nextState: BatchConfirmationCard['state'] =
    res.status === 'completed'
      ? 'completed'
      : res.status === 'partial_failure' || res.status === 'failed'
        ? 'partial_failure'
        : res.status === 'stale'
          ? 'stale'
          : res.status === 'already_executed'
            ? res.priorStatus === 'completed'
              ? 'completed'
              : res.priorStatus === 'partial_failure' || res.priorStatus === 'failed'
                ? 'partial_failure'
                : card.state
            : card.state;
  return {
    ...card,
    state: nextState,
    statusMessage: res.summary,
    items: card.items.map((item) => {
      const o = outcomeMap?.get(item.itemId);
      if (!o) return item;
      return {
        ...item,
        status: o.status,
        detailedStatus: o.detailedStatus,
        errorMessage: o.errorMessage,
      };
    }),
  };
}
