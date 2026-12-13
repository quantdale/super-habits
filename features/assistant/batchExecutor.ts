import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import {
  listLinkedActionRulesForSourceEntity,
  replaceLinkedActionRulesForSourceEntity,
} from '@/core/linked-actions/linkedActions.data';
import type {
  LinkedActionFeature,
  LinkedActionSourceEntityType,
  LinkedActionTriggerType,
} from '@/core/linked-actions/linkedActions.types';
import {
  addCalorieEntry,
  deleteCalorieEntry,
  updateCalorieEntry,
} from '@/features/calories/calories.data';
import { kcalFromMacros } from '@/features/calories/calories.domain';
import type { MealType } from '@/features/calories/types';
import {
  addHabit,
  decrementHabit,
  incrementHabit,
  listHabits,
  updateHabit,
} from '@/features/habits/habits.data';
import { DEFAULT_HABIT_COLOR, DEFAULT_HABIT_ICON } from '@/features/habits/habitPresets';
import type { HabitCategory, HabitIcon, HabitWeekday } from '@/features/habits/types';
import {
  addTodo,
  completeTodo,
  removeTodo,
  setTodoCompletionState,
  updateTodo,
} from '@/features/todos/todos.data';
import type { TodoPriority } from '@/features/todos/types';
import type {
  RoutineExercise,
  RoutineExerciseSet,
  Todo,
  WorkoutModality,
  WorkoutRoutine,
} from '@/core/db/types';
import {
  exerciseSupportsExternalLoad,
  findBuiltInExerciseByName,
  getBuiltInExercise,
} from '@/features/workout/exerciseCatalog';
import {
  addExercise,
  addRoutine,
  addSet,
  listExercises,
  listRoutines,
  updateSetPrescription,
  updateSetsAtomically,
} from '@/features/workout/workout.data';
import type { FocusStartResult } from '@/features/pomodoro/pomodoroCommandBridgeContext';
import { sha256Hex } from '@/lib/checksum';
import { createId } from '@/lib/id';
import { toDateKey } from '@/lib/time';
import {
  readAssistantExecutionLedgerStore,
  readCalorieEntryRow,
  readHabitAndCompletion,
  readLinkedActionEntitySnapshot,
  readLinkedActionRulesSnapshot,
  readRoutineExerciseSetRow,
  readRoutineExerciseSnapshot,
  readTodoRow,
  readWorkoutLogSnapshot,
  readWorkoutRoutineSnapshot,
  writeAssistantExecutionLedgerStore,
} from './assistant.data';
import type {
  ProposedActionDetailedStatus,
  ProposedActionItem,
  UndoDescriptor,
  WorkoutSetSnapshot,
} from './cardSchemas';
import type { AppSection } from '@/core/providers/navigationContext';

/**
 * App-owned hybrid permission, confirmation, batch-safety & undo engine (M4 Amendment B).
 *
 * Guarantees:
 * - Synchronous atomic in-memory guard (`inMemoryInFlight`) acquired BEFORE any
 *   `await` prevents concurrent double-confirm races (`Promise.all`).
 * - Durable, bounded (64-entry LRU) local-only ledger in `app_meta`
 *   (`assistant.execution_ledger.v1`) persists `status`, `completedItemIds`,
 *   `createdRefs`, `itemProgress`, `undoPayloads`, and `updatedAt` across reloads
 *   and interrupted `in_flight` runs without leaking into backups or storing secrets.
 * - Multi-step individual actions (`create_workout_routine`, `add_workout_exercises`,
 *   `log_habit_progress`, `modify_workout_sets`) checkpoint per-sub-write
 *   `itemProgress` durably so retries never duplicate or re-corrupt mutations.
 * - Revalidates target record state + child records (`expectedStateHash`) at
 *   confirmation time and rejects stale confirmations cleanly without mutating.
 * - Safe Undo verifies post-mutation snapshots before reverting and refuses to
 *   overwrite later user edits (`status: 'skipped_modified'`).
 * - Emits `emitSectionRefresh(...)` so Today and mounted sections update immediately.
 */

export const ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES = 64;

export type BatchExecutionContext = {
  startFocusSession?: (durationMinutes: number) => Promise<FocusStartResult>;
};

export type ExecutedItemOutcome = {
  itemId: string;
  status: 'succeeded' | 'failed' | 'skipped';
  detailedStatus: ProposedActionDetailedStatus;
  summary: string;
  section?: AppSection;
  undo?: UndoDescriptor;
  errorMessage?: string;
};

export type BatchExecutionResult =
  | {
      status: 'completed';
      outcomes: ExecutedItemOutcome[];
      summary: string;
      resumedFromInterrupted?: boolean;
    }
  | {
      status: 'partial_failure';
      outcomes: ExecutedItemOutcome[];
      summary: string;
      resumedFromInterrupted?: boolean;
    }
  | {
      status: 'failed';
      outcomes: ExecutedItemOutcome[];
      summary: string;
      resumedFromInterrupted?: boolean;
    }
  | {
      status: 'already_executed';
      priorStatus?: 'completed' | 'partial_failure' | 'failed';
      outcomes?: ExecutedItemOutcome[];
      summary: string;
    }
  | {
      status: 'stale';
      outcomes?: ExecutedItemOutcome[];
      summary: string;
    };

export type AssistantUndoResult =
  | { ok: true; status: 'undone'; message: string }
  | { ok: false; status: 'skipped_modified' | 'not_found' | 'failed'; message: string };

export type LedgerEntryStatus = 'in_flight' | 'completed' | 'partial_failure' | 'failed';

export type WorkoutExerciseStepProgress = {
  exerciseIndex: number;
  exerciseId: string;
  setsCreated: number;
};

export type TodoSnapshot = {
  id: string;
  title: string;
  completed: 0 | 1;
  dueDate: string | null;
  priority: TodoPriority;
  notes: string | null;
  recurrence: string | null;
  deletedAt: string | null;
  updatedAt: string;
};

export type ItemStepProgress =
  | {
      kind: 'create_workout_routine';
      routineId?: string;
      exercises: WorkoutExerciseStepProgress[];
      lastRoutineStateHash?: string;
    }
  | {
      kind: 'add_workout_exercises';
      routineId: string;
      baseSortOrder: number;
      beforeRoutineUpdatedAt?: string;
      exercises: WorkoutExerciseStepProgress[];
      lastRoutineStateHash?: string;
    }
  | {
      kind: 'log_habit_progress';
      habitId: string;
      dateKey: string;
      appliedDelta: number;
      lastCount?: number;
      lastCompletionUpdatedAt?: string | null;
      lastHabitUpdatedAt?: string;
    }
  | {
      kind: 'modify_workout_sets';
      exerciseId: string;
      beforeSets: WorkoutSetSnapshot[];
      updatedSetIds: string[];
      updatedSetUpdatedAt?: Record<string, string>;
      hasCommittedSubWrite: boolean;
    }
  | {
      kind: 'create_todo';
      todoId: string;
      committedTitle?: string;
      committedNotes?: string;
      committedDueDate?: string | null;
      committedPriority?: TodoPriority;
      committedCompleted?: 0 | 1;
    }
  | {
      kind: 'complete_todo';
      todoId: string;
      wasAlreadyCompleted: boolean;
      beforeTodo: TodoSnapshot;
    }
  | {
      kind: 'update_todo';
      todoId: string;
      beforeTodo: TodoSnapshot;
      expectedTitle: string;
      expectedNotes: string;
      expectedDueDate: string | null;
      expectedPriority: TodoPriority;
    }
  | {
      kind: 'log_nutrition_entry';
      entryId: string;
      committedFoodName?: string;
      committedCalories?: number;
      committedProtein?: number;
      committedCarbs?: number;
      committedFats?: number;
      committedFiber?: number;
      committedMealType?: MealType;
      committedConsumedOn?: string;
    };

export type DurableExecutionLedgerEntry = {
  token: string;
  status: LedgerEntryStatus;
  completedItemIds: string[];
  createdRefs: Record<string, string>;
  itemProgress: Record<string, ItemStepProgress>;
  undoPayloads: Record<string, UndoDescriptor>;
  remainingBaselineHashes?: Record<string, string | null>;
  outcomes?: ExecutedItemOutcome[];
  updatedAt: string;
};

type DurableExecutionLedgerStore = {
  version: 1;
  entries: Record<string, DurableExecutionLedgerEntry>;
};

const EMPTY_LEDGER_STORE: DurableExecutionLedgerStore = {
  version: 1,
  entries: {},
};

/** Synchronous process-local guard acquired BEFORE any async validation or DB read. */
const inMemoryInFlight = new Set<string>();

/** Synchronous process-local guard for concurrent Undo execution per undo identity. */
const inMemoryUndoInFlight = new Set<string>();

/** Serializes read-modify-write updates to the durable ledger across concurrent tokens. */
let ledgerWriteQueue: Promise<void> = Promise.resolve();

/** Monotonic millisecond clock for deterministic LRU ordering under fast bursts. */
let lastLedgerTimestampMs = 0;

function nextLedgerTimestampIso(): string {
  const nowMs = Date.now();
  const nextMs = nowMs > lastLedgerTimestampMs ? nowMs : lastLedgerTimestampMs + 1;
  lastLedgerTimestampMs = nextMs;
  return new Date(nextMs).toISOString();
}

/**
 * Test-only reset for process-local in-memory state (simulates a full page reload
 * where in-memory guards are cleared while SQLite `app_meta` persists).
 */
export function resetAssistantExecutionLedgerForTest(): void {
  inMemoryInFlight.clear();
  inMemoryUndoInFlight.clear();
}

export function createExecutionToken(): string {
  return createId('aitok');
}

function normalizeLedgerStore(raw: unknown): DurableExecutionLedgerStore | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (
    obj.version !== 1 ||
    !obj.entries ||
    typeof obj.entries !== 'object' ||
    Array.isArray(obj.entries)
  ) {
    return null;
  }
  const normalizedEntries: Record<string, DurableExecutionLedgerEntry> = {};
  for (const [token, val] of Object.entries(obj.entries as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const entry = val as Record<string, unknown>;
    const status = entry.status;
    if (
      status !== 'in_flight' &&
      status !== 'completed' &&
      status !== 'partial_failure' &&
      status !== 'failed'
    ) {
      continue;
    }
    const completedItemIds = Array.isArray(entry.completedItemIds)
      ? entry.completedItemIds.filter((id): id is string => typeof id === 'string')
      : [];
    const createdRefs: Record<string, string> = {};
    if (
      entry.createdRefs &&
      typeof entry.createdRefs === 'object' &&
      !Array.isArray(entry.createdRefs)
    ) {
      for (const [k, v] of Object.entries(entry.createdRefs as Record<string, unknown>)) {
        if (typeof v === 'string') createdRefs[k] = v;
      }
    }
    const itemProgress =
      entry.itemProgress &&
      typeof entry.itemProgress === 'object' &&
      !Array.isArray(entry.itemProgress)
        ? (entry.itemProgress as Record<string, ItemStepProgress>)
        : {};
    const undoPayloads =
      entry.undoPayloads &&
      typeof entry.undoPayloads === 'object' &&
      !Array.isArray(entry.undoPayloads)
        ? (entry.undoPayloads as Record<string, UndoDescriptor>)
        : {};
    const outcomes = Array.isArray(entry.outcomes)
      ? entry.outcomes.filter(
          (o): o is ExecutedItemOutcome =>
            Boolean(o) &&
            typeof o === 'object' &&
            !Array.isArray(o) &&
            typeof (o as Record<string, unknown>).itemId === 'string' &&
            typeof (o as Record<string, unknown>).status === 'string' &&
            typeof (o as Record<string, unknown>).detailedStatus === 'string' &&
            typeof (o as Record<string, unknown>).summary === 'string',
        )
      : undefined;
    const remainingBaselineHashes: Record<string, string | null> | undefined =
      entry.remainingBaselineHashes &&
      typeof entry.remainingBaselineHashes === 'object' &&
      !Array.isArray(entry.remainingBaselineHashes)
        ? Object.fromEntries(
            Object.entries(entry.remainingBaselineHashes as Record<string, unknown>).filter(
              ([, v]) => typeof v === 'string' || v === null,
            ) as [string, string | null][],
          )
        : undefined;
    const updatedAt = typeof entry.updatedAt === 'string' ? entry.updatedAt : '';
    normalizedEntries[token] = {
      token,
      status,
      completedItemIds,
      createdRefs,
      itemProgress,
      undoPayloads,
      ...(remainingBaselineHashes ? { remainingBaselineHashes } : {}),
      ...(outcomes ? { outcomes } : {}),
      updatedAt,
    };
  }
  return { version: 1, entries: normalizedEntries };
}

async function readDurableLedger(): Promise<DurableExecutionLedgerStore> {
  return readAssistantExecutionLedgerStore<DurableExecutionLedgerStore>(
    EMPTY_LEDGER_STORE,
    normalizeLedgerStore,
  );
}

function pruneLedgerEntries(
  entries: Record<string, DurableExecutionLedgerEntry>,
): Record<string, DurableExecutionLedgerEntry> {
  const all = Object.values(entries);
  if (all.length <= ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES) {
    return entries;
  }
  const byNewest = (a: DurableExecutionLedgerEntry, b: DurableExecutionLedgerEntry): number => {
    if (a.updatedAt === b.updatedAt) return 0;
    return a.updatedAt > b.updatedAt ? -1 : 1;
  };
  // Always retain unresolved recovery checkpoints (in_flight / partial_failure / failed)
  // ahead of completed entries so subsequent completed actions never evict pending retries.
  const unresolved = all.filter((e) => e.status !== 'completed').sort(byNewest);
  const completed = all.filter((e) => e.status === 'completed').sort(byNewest);
  const prioritized = [...unresolved, ...completed];
  const kept: Record<string, DurableExecutionLedgerEntry> = {};
  for (const entry of prioritized.slice(0, ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES)) {
    kept[entry.token] = entry;
  }
  return kept;
}

async function persistLedgerEntry(entry: DurableExecutionLedgerEntry): Promise<void> {
  const writeTask = async (): Promise<void> => {
    const current = await readDurableLedger();
    const stamped: DurableExecutionLedgerEntry = {
      ...entry,
      completedItemIds: [...entry.completedItemIds],
      createdRefs: { ...entry.createdRefs },
      itemProgress: JSON.parse(JSON.stringify(entry.itemProgress)) as Record<
        string,
        ItemStepProgress
      >,
      undoPayloads: { ...entry.undoPayloads },
      ...(entry.remainingBaselineHashes
        ? { remainingBaselineHashes: { ...entry.remainingBaselineHashes } }
        : {}),
      ...(entry.outcomes
        ? { outcomes: JSON.parse(JSON.stringify(entry.outcomes)) as ExecutedItemOutcome[] }
        : {}),
      updatedAt: nextLedgerTimestampIso(),
    };
    const nextEntries = pruneLedgerEntries({
      ...current.entries,
      [stamped.token]: stamped,
    });
    await writeAssistantExecutionLedgerStore<DurableExecutionLedgerStore>({
      version: 1,
      entries: nextEntries,
    });
  };

  const run = ledgerWriteQueue.then(writeTask, writeTask);
  ledgerWriteQueue = run.catch(() => undefined);
  await run;
}

/** Read the current durable ledger entry for a token (inspection / recovery helper). */
export async function getDurableExecutionLedgerEntry(
  executionToken: string,
): Promise<DurableExecutionLedgerEntry | null> {
  const store = await readDurableLedger();
  return store.entries[executionToken] ?? null;
}

function inferLinkedSourceEntityType(feature: string): string {
  switch (feature) {
    case 'todos':
      return 'todo';
    case 'habits':
      return 'habit';
    case 'workout':
      return 'workout_routine';
    case 'calories':
      return 'calorie_log';
    case 'pomodoro':
      return 'pomodoro_timer';
    default:
      return '';
  }
}

function inferLinkedTargetEntityType(feature: string): string {
  switch (feature) {
    case 'todos':
      return 'todo';
    case 'habits':
      return 'habit';
    case 'workout':
      return 'workout_routine';
    case 'calories':
      return 'calorie_log';
    case 'pomodoro':
      return 'pomodoro_session';
    default:
      return '';
  }
}

function hasCommittedSubWrite(progress: ItemStepProgress | undefined): boolean {
  if (!progress) return false;
  switch (progress.kind) {
    case 'create_workout_routine':
      return Boolean(progress.routineId) || progress.exercises.length > 0;
    case 'add_workout_exercises':
      return progress.exercises.length > 0;
    case 'log_habit_progress':
      return progress.appliedDelta > 0;
    case 'modify_workout_sets':
      return progress.hasCommittedSubWrite || progress.updatedSetIds.length > 0;
    case 'create_todo':
    case 'complete_todo':
    case 'update_todo':
      return Boolean(progress.todoId);
    case 'log_nutrition_entry':
      return Boolean(progress.entryId);
    default:
      return false;
  }
}

function toTodoSnapshot(row: Todo): TodoSnapshot {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    dueDate: row.due_date ?? null,
    priority: row.priority,
    notes: row.notes ?? null,
    recurrence: row.recurrence ?? null,
    deletedAt: row.deleted_at ?? null,
    updatedAt: row.updated_at,
  };
}

function computeTodoSnapshotHash(snap: TodoSnapshot): string {
  return `todo:${sha256Hex(
    JSON.stringify({
      id: snap.id,
      title: snap.title,
      completed: snap.completed,
      due_date: snap.dueDate ?? null,
      priority: snap.priority,
      notes: snap.notes ?? null,
      recurrence: snap.recurrence ?? null,
      deleted_at: snap.deletedAt ?? null,
      updated_at: snap.updatedAt,
    }),
  )}`;
}

function computeWorkoutRoutineSnapshotHash(
  target: Pick<
    WorkoutRoutine,
    'id' | 'name' | 'description' | 'goal_tag' | 'deleted_at' | 'updated_at'
  >,
  exercises: readonly RoutineExercise[],
  sets: readonly RoutineExerciseSet[],
): string {
  return `routine:${sha256Hex(
    JSON.stringify({
      routine: {
        id: target.id,
        name: target.name,
        description: target.description ?? null,
        goal_tag: target.goal_tag ?? null,
        deleted_at: target.deleted_at ?? null,
        updated_at: target.updated_at,
      },
      exercises: exercises.map((e) => ({
        id: e.id,
        catalog_exercise_id: e.catalog_exercise_id ?? null,
        name: e.name,
        sort_order: e.sort_order,
        modality: e.modality ?? null,
        notes: e.notes ?? null,
        deleted_at: e.deleted_at ?? null,
        updated_at: e.updated_at,
      })),
      sets: sets.map((s) => ({
        id: s.id,
        exercise_id: s.exercise_id,
        set_number: s.set_number,
        active_seconds: s.active_seconds,
        rest_seconds: s.rest_seconds,
        target_reps_min: s.target_reps_min ?? null,
        target_reps_max: s.target_reps_max ?? null,
        target_load: s.target_load ?? null,
        target_duration_seconds: s.target_duration_seconds ?? null,
        target_distance: s.target_distance ?? null,
        target_pace: s.target_pace ?? null,
        deleted_at: s.deleted_at ?? null,
        updated_at: s.updated_at,
      })),
    }),
  )}`;
}

function getUndoLockKey(undo: UndoDescriptor): string {
  switch (undo.kind) {
    case 'delete_todo':
    case 'uncomplete_todo':
      return `${undo.kind}:${undo.todoId}`;
    case 'reverse_habit_increment':
      return `${undo.kind}:${undo.habitId}:${undo.dateKey}`;
    case 'delete_calorie_entry':
      return `${undo.kind}:${undo.entryId}`;
    case 'restore_workout_sets':
      return `${undo.kind}:${undo.exerciseId}`;
  }
}

function linkedEntityTargetKey(entityType: string, entityId: string): string | null {
  if (!entityId) return null;
  if (entityType === 'todo') return `todo:${entityId}`;
  if (entityType === 'habit') return `habit:${entityId}`;
  if (entityType === 'workout_routine') return `workout_routine:${entityId}`;
  return null;
}

async function addTransitiveLinkedTargets(
  touched: Set<string>,
  initialSource: {
    feature: LinkedActionFeature;
    entityType: LinkedActionSourceEntityType;
    entityId: string;
  },
): Promise<void> {
  const queue: {
    feature: LinkedActionFeature;
    entityType: LinkedActionSourceEntityType;
    entityId: string;
    depth: number;
  }[] = [{ ...initialSource, depth: 0 }];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    const visitKey = `${current.feature}:${current.entityType}:${current.entityId}`;
    if (visited.has(visitKey) || current.depth >= 3) continue;
    visited.add(visitKey);
    try {
      const rules = await listLinkedActionRulesForSourceEntity({
        feature: current.feature,
        entityType: current.entityType,
        entityId: current.entityId,
      });
      for (const rule of rules) {
        if (rule.isUnsupported || rule.status !== 'active') continue;
        const targetEntityId = rule.target.entityId;
        if (!targetEntityId) continue;
        const targetKey = linkedEntityTargetKey(rule.target.entityType, targetEntityId);
        if (targetKey) {
          touched.add(targetKey);
        }
        if (
          rule.target.feature === 'todos' ||
          rule.target.feature === 'habits' ||
          rule.target.feature === 'workout'
        ) {
          queue.push({
            feature: rule.target.feature,
            entityType: rule.target.entityType as LinkedActionSourceEntityType,
            entityId: targetEntityId,
            depth: current.depth + 1,
          });
        }
      }
    } catch {
      // Best-effort linked target discovery; never fail a committed item.
    }
  }
}

async function collectTouchedTargetKeysForCompletedItem(
  item: ProposedActionItem,
  outcome: ExecutedItemOutcome,
  createdRefs: ReadonlyMap<string, string>,
): Promise<Set<string>> {
  const touched = new Set<string>();
  const p = item.payload;
  const resolveRef = (raw: string): string => (raw ? (createdRefs.get(raw) ?? raw) : raw);

  switch (item.kind) {
    case 'create_todo': {
      const todoId =
        outcome.undo?.kind === 'delete_todo'
          ? outcome.undo.todoId
          : typeof p.refKey === 'string' && p.refKey.trim()
            ? (createdRefs.get(p.refKey.trim()) ?? '')
            : '';
      if (todoId) touched.add(`todo:${todoId}`);
      break;
    }
    case 'complete_todo': {
      const todoId = resolveRef(asStr(p.todoId).trim());
      if (todoId) {
        touched.add(`todo:${todoId}`);
        await addTransitiveLinkedTargets(touched, {
          feature: 'todos',
          entityType: 'todo',
          entityId: todoId,
        });
      }
      break;
    }
    case 'edit_todo':
    case 'reschedule_todo': {
      const todoId = resolveRef(asStr(p.todoId).trim());
      if (todoId) touched.add(`todo:${todoId}`);
      break;
    }
    case 'create_habit': {
      const habitId =
        typeof p.refKey === 'string' && p.refKey.trim()
          ? (createdRefs.get(p.refKey.trim()) ?? '')
          : '';
      if (habitId) touched.add(`habit:${habitId}`);
      break;
    }
    case 'log_habit_progress': {
      const habitId = resolveRef(asStr(p.habitId).trim());
      if (habitId) {
        touched.add(`habit:${habitId}`);
        await addTransitiveLinkedTargets(touched, {
          feature: 'habits',
          entityType: 'habit',
          entityId: habitId,
        });
      }
      break;
    }
    case 'edit_habit_schedule': {
      const habitId = resolveRef(asStr(p.habitId).trim());
      if (habitId) touched.add(`habit:${habitId}`);
      break;
    }
    case 'create_workout_routine': {
      const routineId =
        typeof p.refKey === 'string' && p.refKey.trim()
          ? (createdRefs.get(p.refKey.trim()) ?? '')
          : '';
      if (routineId) touched.add(`workout_routine:${routineId}`);
      break;
    }
    case 'add_workout_exercises': {
      const routineId = resolveRef(asStr(p.routineId).trim());
      if (routineId) touched.add(`workout_routine:${routineId}`);
      break;
    }
    case 'modify_workout_sets': {
      const exerciseId = resolveRef(asStr(p.exerciseId).trim());
      if (exerciseId) {
        touched.add(`routine_exercise:${exerciseId}`);
        try {
          const snap = await readRoutineExerciseSnapshot(exerciseId);
          if (snap?.exercise.routine_id) {
            touched.add(`workout_routine:${snap.exercise.routine_id}`);
          }
        } catch {
          // Best-effort parent routine lookup.
        }
      }
      break;
    }
    case 'log_nutrition_entry': {
      await addTransitiveLinkedTargets(touched, {
        feature: 'calories',
        entityType: 'calorie_log',
        entityId: 'calories_daily',
      });
      break;
    }
    case 'create_linked_action': {
      const sourceFeature = asStr(p.sourceFeature).trim();
      const sourceEntityType =
        asStr(p.sourceEntityType).trim() || inferLinkedSourceEntityType(sourceFeature);
      const sourceEntityId = resolveRef(asStr(p.sourceEntityId).trim());
      if (sourceFeature && sourceEntityType && sourceEntityId) {
        touched.add(`linked_action_source:${sourceFeature}:${sourceEntityType}:${sourceEntityId}`);
      }
      break;
    }
    case 'start_focus_session':
    default:
      break;
  }

  return touched;
}

function getRemainingItemDependencyKeys(
  item: ProposedActionItem,
  createdRefs: ReadonlyMap<string, string>,
): Set<string> {
  const deps = new Set<string>();
  const p = item.payload;
  const resolveRef = (raw: string): string => (raw ? (createdRefs.get(raw) ?? raw) : raw);

  const rawWorkoutLogId =
    typeof p.workoutLogId === 'string' && p.workoutLogId.trim()
      ? p.workoutLogId.trim()
      : typeof p.logId === 'string' && p.logId.trim()
        ? p.logId.trim()
        : '';
  if (rawWorkoutLogId) {
    deps.add(`workout_log:${resolveRef(rawWorkoutLogId)}`);
  }

  switch (item.kind) {
    case 'complete_todo':
    case 'edit_todo':
    case 'reschedule_todo': {
      const todoId = resolveRef(asStr(p.todoId).trim());
      if (todoId) deps.add(`todo:${todoId}`);
      break;
    }
    case 'log_habit_progress':
    case 'edit_habit_schedule': {
      const habitId = resolveRef(asStr(p.habitId).trim());
      if (habitId) deps.add(`habit:${habitId}`);
      break;
    }
    case 'add_workout_exercises': {
      const routineId = resolveRef(asStr(p.routineId).trim());
      if (routineId) deps.add(`workout_routine:${routineId}`);
      break;
    }
    case 'modify_workout_sets': {
      const exerciseId = resolveRef(asStr(p.exerciseId).trim());
      if (exerciseId) deps.add(`routine_exercise:${exerciseId}`);
      break;
    }
    case 'create_linked_action': {
      const sourceFeature = asStr(p.sourceFeature).trim();
      const sourceEntityType =
        asStr(p.sourceEntityType).trim() || inferLinkedSourceEntityType(sourceFeature);
      const sourceEntityId = resolveRef(asStr(p.sourceEntityId).trim());
      const targetFeature = asStr(p.targetFeature).trim();
      const targetEntityType =
        asStr(p.targetEntityType).trim() || inferLinkedTargetEntityType(targetFeature);
      const targetEntityId = resolveRef(asStr(p.targetEntityId).trim());
      if (sourceFeature && sourceEntityType && sourceEntityId) {
        deps.add(`linked_action_source:${sourceFeature}:${sourceEntityType}:${sourceEntityId}`);
      }
      const sourceKey = linkedEntityTargetKey(sourceEntityType, sourceEntityId);
      if (sourceKey) deps.add(sourceKey);
      const targetKey = linkedEntityTargetKey(targetEntityType, targetEntityId);
      if (targetKey) deps.add(targetKey);
      break;
    }
    default:
      break;
  }

  return deps;
}

function hasAnyKeyOverlap(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  for (const key of a) {
    if (b.has(key)) return true;
  }
  return false;
}

export async function computeTargetStateHash(
  item: ProposedActionItem,
  createdRefs?: ReadonlyMap<string, string>,
): Promise<string> {
  const payload = item.payload;
  const resolveRef = (raw: string): string => (raw ? (createdRefs?.get(raw) ?? raw) : raw);

  const rawWorkoutLogId =
    typeof payload.workoutLogId === 'string' && payload.workoutLogId.trim()
      ? payload.workoutLogId.trim()
      : typeof payload.logId === 'string' && payload.logId.trim()
        ? payload.logId.trim()
        : '';
  const workoutLogId = resolveRef(rawWorkoutLogId);
  if (workoutLogId) {
    const snap = await readWorkoutLogSnapshot(workoutLogId);
    if (!snap) return `workout_log:${workoutLogId}:missing`;
    const { log: logRow, exercises: sessionExercises, sets: sessionSets } = snap;
    return `workout_log:${sha256Hex(
      JSON.stringify({
        log: {
          id: logRow.id,
          routine_id: logRow.routine_id,
          notes: logRow.notes ?? null,
          completed_at: logRow.completed_at,
          started_at: logRow.started_at ?? null,
          ended_at: logRow.ended_at ?? null,
          duration_seconds: logRow.duration_seconds ?? null,
          routine_name: logRow.routine_name ?? null,
        },
        exercises: sessionExercises.map((e) => ({
          id: e.id,
          exercise_name: e.exercise_name,
          sets_completed: e.sets_completed,
          catalog_exercise_id: e.catalog_exercise_id ?? null,
          modality: e.modality ?? null,
        })),
        sets: sessionSets.map((s) => ({
          id: s.id,
          session_exercise_id: s.session_exercise_id,
          set_number: s.set_number,
          weight: s.weight ?? null,
          reps: s.reps ?? null,
          weight_unit: s.weight_unit ?? null,
          completed: s.completed,
          duration_seconds: s.duration_seconds ?? null,
          distance: s.distance ?? null,
          pace: s.pace ?? null,
          effort_value: s.effort_value ?? null,
          effort_scale: s.effort_scale ?? null,
        })),
      }),
    )}`;
  }

  switch (item.kind) {
    case 'complete_todo':
    case 'edit_todo':
    case 'reschedule_todo': {
      const todoId = resolveRef(typeof payload.todoId === 'string' ? payload.todoId.trim() : '');
      if (!todoId) return 'todo:none';
      const target = await readTodoRow(todoId);
      if (!target) return `todo:${todoId}:missing`;
      return computeTodoSnapshotHash(toTodoSnapshot(target));
    }
    case 'log_habit_progress':
    case 'edit_habit_schedule': {
      const habitId = resolveRef(typeof payload.habitId === 'string' ? payload.habitId.trim() : '');
      if (!habitId) return 'habit:none';
      const dateKey =
        typeof payload.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.dateKey)
          ? payload.dateKey
          : toDateKey();
      const { habit: target, completion } = await readHabitAndCompletion(habitId, dateKey);
      if (!target) return `habit:${habitId}:missing`;
      return `habit:${sha256Hex(
        JSON.stringify({
          id: target.id,
          name: target.name,
          target_per_day: target.target_per_day,
          unit: target.unit ?? null,
          category: target.category,
          reminder_time: target.reminder_time ?? null,
          rule_history: target.rule_history ?? '[]',
          status: target.status ?? 'active',
          lifecycle_history: target.lifecycle_history ?? null,
          deleted_at: target.deleted_at ?? null,
          updated_at: target.updated_at,
          date_key: dateKey,
          completion_count: completion?.count ?? 0,
          completion_updated_at: completion?.updated_at ?? null,
        }),
      )}`;
    }
    case 'add_workout_exercises': {
      const routineId = resolveRef(
        typeof payload.routineId === 'string' ? payload.routineId.trim() : '',
      );
      if (!routineId) return 'routine:none';
      const snap = await readWorkoutRoutineSnapshot(routineId);
      if (!snap) return `routine:${routineId}:missing`;
      const { routine: target, exercises, sets } = snap;
      return computeWorkoutRoutineSnapshotHash(target, exercises, sets);
    }
    case 'modify_workout_sets': {
      const exerciseId = resolveRef(
        typeof payload.exerciseId === 'string' ? payload.exerciseId.trim() : '',
      );
      if (!exerciseId) return 'exercise:none';
      const snap = await readRoutineExerciseSnapshot(exerciseId);
      if (!snap) return `exercise:${exerciseId}:missing`;
      return computeExerciseSnapshotHash(snap.exercise, snap.sets);
    }
    case 'create_linked_action': {
      const sourceFeature = asStr(payload.sourceFeature).trim();
      const sourceEntityType =
        asStr(payload.sourceEntityType).trim() || inferLinkedSourceEntityType(sourceFeature);
      const sourceEntityId = resolveRef(asStr(payload.sourceEntityId).trim());
      const targetFeature = asStr(payload.targetFeature).trim();
      const targetEntityType =
        asStr(payload.targetEntityType).trim() || inferLinkedTargetEntityType(targetFeature);
      const targetEntityId = resolveRef(asStr(payload.targetEntityId).trim());
      if (!sourceFeature || !sourceEntityType || !sourceEntityId) {
        return 'linked_action:none';
      }
      const [rules, sourceEntityState, targetEntityState] = await Promise.all([
        readLinkedActionRulesSnapshot({
          sourceFeature,
          sourceEntityType,
          sourceEntityId,
        }),
        readLinkedActionEntitySnapshot(sourceEntityType, sourceEntityId),
        targetEntityType && targetEntityId
          ? readLinkedActionEntitySnapshot(targetEntityType, targetEntityId)
          : Promise.resolve(null),
      ]);
      return `linked_action:${sha256Hex(
        JSON.stringify({
          sourceFeature,
          sourceEntityType,
          sourceEntityId,
          sourceEntityState,
          targetFeature,
          targetEntityType,
          targetEntityId,
          targetEntityState,
          rules,
        }),
      )}`;
    }
    default:
      return `${item.kind}:stateless`;
  }
}

function asStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function toWorkoutSetSnapshot(s: RoutineExerciseSet): WorkoutSetSnapshot {
  return {
    id: s.id,
    setNumber: s.set_number,
    activeSeconds: s.active_seconds,
    restSeconds: s.rest_seconds,
    targetRepsMin: s.target_reps_min ?? null,
    targetRepsMax: s.target_reps_max ?? null,
    targetLoad: s.target_load ?? null,
    targetDurationSeconds: s.target_duration_seconds ?? null,
    targetDistance: s.target_distance ?? null,
    targetPace: s.target_pace ?? null,
    deletedAt: s.deleted_at ?? null,
    updatedAt: s.updated_at,
  };
}

function computeExerciseSnapshotHash(
  exercise: RoutineExercise,
  sets: RoutineExerciseSet[],
): string {
  return `exercise:${sha256Hex(
    JSON.stringify({
      exercise: {
        id: exercise.id,
        routine_id: exercise.routine_id,
        name: exercise.name,
        sort_order: exercise.sort_order,
        notes: exercise.notes ?? null,
        deleted_at: exercise.deleted_at ?? null,
        updated_at: exercise.updated_at,
      },
      sets: sets.map((s) => ({
        id: s.id,
        set_number: s.set_number,
        active_seconds: s.active_seconds,
        rest_seconds: s.rest_seconds,
        target_reps_min: s.target_reps_min ?? null,
        target_reps_max: s.target_reps_max ?? null,
        target_load: s.target_load ?? null,
        target_duration_seconds: s.target_duration_seconds ?? null,
        target_distance: s.target_distance ?? null,
        target_pace: s.target_pace ?? null,
        deleted_at: s.deleted_at ?? null,
        updated_at: s.updated_at,
      })),
    }),
  )}`;
}

export function validateFocusDurationMinutes(
  raw: unknown,
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return { ok: false, error: 'Focus duration must be a number between 1 and 180 minutes.' };
  }
  const rounded = Math.round(raw);
  if (rounded < 1 || rounded > 180) {
    return { ok: false, error: 'Focus duration must be between 1 and 180 minutes.' };
  }
  return { ok: true, value: rounded };
}

export function validateModifyWorkoutSetPayload(payload: Record<string, unknown>):
  | {
      ok: true;
      value: {
        targetReps?: number;
        targetLoad?: number;
        restSeconds?: number;
      };
    }
  | { ok: false; error: string } {
  let targetReps: number | undefined;
  if (payload.reps !== undefined && payload.reps !== null) {
    if (typeof payload.reps !== 'number' || !Number.isFinite(payload.reps) || payload.reps < 1) {
      return { ok: false, error: 'Target reps must be a positive number.' };
    }
    targetReps = Math.round(payload.reps);
  }
  let targetLoad: number | undefined;
  if (payload.load !== undefined && payload.load !== null) {
    if (typeof payload.load !== 'number' || !Number.isFinite(payload.load) || payload.load < 0) {
      return { ok: false, error: 'Target load must be a non-negative number.' };
    }
    targetLoad = payload.load;
  }
  let restSeconds: number | undefined;
  if (payload.restSeconds !== undefined && payload.restSeconds !== null) {
    if (
      typeof payload.restSeconds !== 'number' ||
      !Number.isFinite(payload.restSeconds) ||
      payload.restSeconds < 0 ||
      Math.round(payload.restSeconds) > 1800
    ) {
      return { ok: false, error: 'Rest seconds must be between 0 and 1800.' };
    }
    restSeconds = Math.round(payload.restSeconds);
  }
  if (targetReps === undefined && targetLoad === undefined && restSeconds === undefined) {
    return {
      ok: false,
      error: 'Specify at least one prescription change (reps, load, or restSeconds).',
    };
  }
  return { ok: true, value: { targetReps, targetLoad, restSeconds } };
}

export function validateHabitTargetPerDay(
  raw: unknown,
  defaultWhenOmitted?: number,
): { ok: true; value: number | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: defaultWhenOmitted };
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return { ok: false, error: 'Habit targetPerDay must be a number between 1 and 99.' };
  }
  const rounded = Math.round(raw);
  if (rounded < 1 || rounded > 99) {
    return { ok: false, error: 'Habit targetPerDay must be between 1 and 99.' };
  }
  return { ok: true, value: rounded };
}

export function validateHabitCategoryInput(
  raw: unknown,
  defaultWhenOmitted?: HabitCategory,
): { ok: true; value: HabitCategory | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: defaultWhenOmitted };
  }
  if (raw === 'morning' || raw === 'afternoon' || raw === 'evening' || raw === 'anytime') {
    return { ok: true, value: raw };
  }
  return {
    ok: false,
    error: 'Habit category must be one of: morning, afternoon, evening, anytime.',
  };
}

export function validateHabitWeekdaysInput(
  raw: unknown,
): { ok: true; value: HabitWeekday[] | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Habit weekdays must be an array of integers 0-6.' };
  }
  const days: HabitWeekday[] = [];
  for (const item of raw) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item > 6) {
      return { ok: false, error: 'Each habit weekday must be an integer between 0 and 6.' };
    }
    days.push(item as HabitWeekday);
  }
  return { ok: true, value: days };
}

export function validateTodoPriorityInput(
  raw: unknown,
  defaultWhenOmitted?: TodoPriority,
): { ok: true; value: TodoPriority | undefined } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: defaultWhenOmitted };
  }
  if (raw === 'low' || raw === 'normal' || raw === 'urgent') {
    return { ok: true, value: raw };
  }
  return { ok: false, error: 'Task priority must be one of: low, normal, urgent.' };
}

export function validateDateKeyField(
  raw: unknown,
  fieldName: string,
  options?: { allowEmptyClear?: boolean },
): { ok: true; value: string | null | undefined } | { ok: false; error: string } {
  if (raw === undefined) {
    return { ok: true, value: undefined };
  }
  if (raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${fieldName} must be a YYYY-MM-DD date string.` };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    if (options?.allowEmptyClear) {
      return { ok: true, value: null };
    }
    return { ok: false, error: `${fieldName} must be a YYYY-MM-DD date string.` };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { ok: false, error: `${fieldName} must use YYYY-MM-DD format.` };
  }
  return { ok: true, value: trimmed };
}

export function validateMealTypeInput(
  raw: unknown,
): { ok: true; value: MealType } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: 'snack' };
  }
  if (raw === 'breakfast' || raw === 'lunch' || raw === 'dinner' || raw === 'snack') {
    return { ok: true, value: raw };
  }
  return { ok: false, error: 'mealType must be one of: breakfast, lunch, dinner, snack.' };
}

export function validateWorkoutExercisesPayload(
  raw: unknown,
  requireNonEmpty: boolean,
): { ok: true; exercises: Record<string, unknown>[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    if (requireNonEmpty) {
      return { ok: false, error: 'At least one exercise is required.' };
    }
    return { ok: true, exercises: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'exercises must be an array.' };
  }
  if (requireNonEmpty && raw.length === 0) {
    return { ok: false, error: 'At least one exercise is required.' };
  }
  const validated: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Each workout exercise must be an object with a name.' };
    }
    const ex = item as Record<string, unknown>;
    const exName = typeof ex.name === 'string' ? ex.name.trim() : '';
    if (!exName) {
      return { ok: false, error: 'Each workout exercise requires a non-empty name.' };
    }
    if (ex.sets !== undefined && ex.sets !== null) {
      if (Array.isArray(ex.sets)) {
        if (ex.sets.length === 0 || ex.sets.length > 10) {
          return { ok: false, error: `Exercise "${exName}" sets array must contain 1 to 10 sets.` };
        }
        for (const s of ex.sets) {
          if (!s || typeof s !== 'object' || Array.isArray(s)) {
            return { ok: false, error: `Exercise "${exName}" contains an invalid set entry.` };
          }
          const setObj = s as Record<string, unknown>;
          for (const key of ['reps', 'targetRepsMin', 'targetRepsMax'] as const) {
            const v = setObj[key];
            if (v !== undefined && v !== null) {
              if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) {
                return {
                  ok: false,
                  error: `Exercise "${exName}" ${key} must be a positive number.`,
                };
              }
            }
          }
          for (const key of ['load', 'weightKg', 'weight', 'targetLoad'] as const) {
            const v = setObj[key];
            if (v !== undefined && v !== null) {
              if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
                return {
                  ok: false,
                  error: `Exercise "${exName}" ${key} must be a non-negative number.`,
                };
              }
            }
          }
          for (const key of ['restSeconds', 'rest'] as const) {
            const v = setObj[key];
            if (v !== undefined && v !== null) {
              if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || Math.round(v) > 1800) {
                return {
                  ok: false,
                  error: `Exercise "${exName}" restSeconds must be between 0 and 1800.`,
                };
              }
            }
          }
          for (const key of ['durationSeconds', 'duration', 'targetDurationSeconds'] as const) {
            const v = setObj[key];
            if (v !== undefined && v !== null) {
              if (typeof v !== 'number' || !Number.isFinite(v) || v < 5 || Math.round(v) > 3600) {
                return {
                  ok: false,
                  error: `Exercise "${exName}" durationSeconds must be between 5 and 3600.`,
                };
              }
            }
          }
        }
      } else if (
        typeof ex.sets !== 'number' ||
        !Number.isFinite(ex.sets) ||
        Math.round(ex.sets) < 1 ||
        Math.round(ex.sets) > 10
      ) {
        return {
          ok: false,
          error: `Exercise "${exName}" sets must be between 1 and 10.`,
        };
      }
    }
    for (const key of ['reps', 'targetRepsMin', 'targetRepsMax'] as const) {
      const v = ex[key];
      if (v !== undefined && v !== null) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) {
          return { ok: false, error: `Exercise "${exName}" ${key} must be a positive number.` };
        }
      }
    }
    for (const key of ['load', 'weightKg', 'weight', 'targetLoad'] as const) {
      const v = ex[key];
      if (v !== undefined && v !== null) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
          return { ok: false, error: `Exercise "${exName}" ${key} must be a non-negative number.` };
        }
      }
    }
    for (const key of ['restSeconds', 'rest'] as const) {
      const v = ex[key];
      if (v !== undefined && v !== null) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || Math.round(v) > 1800) {
          return {
            ok: false,
            error: `Exercise "${exName}" restSeconds must be between 0 and 1800.`,
          };
        }
      }
    }
    for (const key of ['durationSeconds', 'duration', 'targetDurationSeconds'] as const) {
      const v = ex[key];
      if (v !== undefined && v !== null) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 5 || Math.round(v) > 3600) {
          return {
            ok: false,
            error: `Exercise "${exName}" durationSeconds must be between 5 and 3600.`,
          };
        }
      }
    }
    validated.push(ex);
  }
  return { ok: true, exercises: validated };
}

function resolveModifyWorkoutSetTargets(payload: Record<string, unknown>): {
  targetReps?: number;
  targetLoad?: number;
  restSeconds?: number;
} {
  const checked = validateModifyWorkoutSetPayload(payload);
  if (!checked.ok) {
    throw new Error(checked.error);
  }
  return checked.value;
}

function setMatchesSnapshot(current: RoutineExerciseSet, expected: WorkoutSetSnapshot): boolean {
  return (
    current.updated_at === expected.updatedAt &&
    current.set_number === expected.setNumber &&
    current.active_seconds === expected.activeSeconds &&
    current.rest_seconds === expected.restSeconds &&
    (current.target_reps_min ?? null) === expected.targetRepsMin &&
    (current.target_reps_max ?? null) === expected.targetRepsMax &&
    (current.target_load ?? null) === expected.targetLoad &&
    (current.target_duration_seconds ?? null) === expected.targetDurationSeconds &&
    (current.target_distance ?? null) === expected.targetDistance &&
    (current.target_pace ?? null) === expected.targetPace &&
    (current.deleted_at ?? null) === expected.deletedAt
  );
}

/**
 * Revalidates a partially-completed `modify_workout_sets` retry against
 * `expectedStateHash`: sets in `progress.updatedSetIds` whose live prescriptions
 * still match our earlier attempt are restored to `progress.beforeSets` in the
 * reconstructed snapshot, while any external edit to an already-updated set, an
 * untouched set, set count, or the parent exercise still triggers `stale`.
 */
async function revalidatePartialModifyWorkoutSets(
  item: ProposedActionItem,
  progress: Extract<ItemStepProgress, { kind: 'modify_workout_sets' }>,
  createdRefs: Map<string, string>,
  expectedStateHash?: string | null,
): Promise<boolean> {
  const effectiveExpectedHash = expectedStateHash ?? item.expectedStateHash;
  if (!effectiveExpectedHash) return true;
  const rawExerciseId = asStr(item.payload.exerciseId).trim();
  const exerciseId = createdRefs.get(rawExerciseId) ?? rawExerciseId;
  if (!exerciseId || exerciseId !== progress.exerciseId) return false;

  const snap = await readRoutineExerciseSnapshot(exerciseId);
  if (!snap || snap.exercise.deleted_at !== null) return false;
  if (snap.sets.length !== progress.beforeSets.length) return false;

  const beforeById = new Map(progress.beforeSets.map((s) => [s.id, s]));
  const updatedSetIdSet = new Set(progress.updatedSetIds);
  const liveById = new Map(snap.sets.map((s) => [s.id, s]));
  for (const updatedId of updatedSetIdSet) {
    if (!liveById.has(updatedId) || !beforeById.has(updatedId)) {
      return false;
    }
  }

  const { targetReps, targetLoad, restSeconds } = resolveModifyWorkoutSetTargets(item.payload);
  const reconstructedSets: RoutineExerciseSet[] = [];

  for (const liveSet of snap.sets) {
    if (!updatedSetIdSet.has(liveSet.id)) {
      reconstructedSets.push(liveSet);
      continue;
    }
    const beforeSet = beforeById.get(liveSet.id);
    if (!beforeSet) return false;

    const recordedUpdatedAt = progress.updatedSetUpdatedAt?.[liveSet.id];
    if (recordedUpdatedAt !== undefined && liveSet.updated_at !== recordedUpdatedAt) {
      return false;
    }

    const expectedRepsMin = targetReps !== undefined ? targetReps : beforeSet.targetRepsMin;
    const expectedRepsMax = targetReps !== undefined ? targetReps : beforeSet.targetRepsMax;
    const expectedLoad = targetLoad !== undefined ? targetLoad : beforeSet.targetLoad;
    const expectedRest = restSeconds !== undefined ? restSeconds : beforeSet.restSeconds;

    if (
      (liveSet.target_reps_min ?? null) !== expectedRepsMin ||
      (liveSet.target_reps_max ?? null) !== expectedRepsMax ||
      (liveSet.target_load ?? null) !== expectedLoad ||
      liveSet.rest_seconds !== expectedRest ||
      liveSet.set_number !== beforeSet.setNumber ||
      liveSet.active_seconds !== beforeSet.activeSeconds ||
      (liveSet.target_duration_seconds ?? null) !== beforeSet.targetDurationSeconds ||
      (liveSet.target_distance ?? null) !== beforeSet.targetDistance ||
      (liveSet.target_pace ?? null) !== beforeSet.targetPace ||
      (liveSet.deleted_at ?? null) !== beforeSet.deletedAt
    ) {
      return false;
    }

    reconstructedSets.push({
      id: beforeSet.id,
      exercise_id: snap.exercise.id,
      set_number: beforeSet.setNumber,
      active_seconds: beforeSet.activeSeconds,
      rest_seconds: beforeSet.restSeconds,
      target_reps_min: beforeSet.targetRepsMin,
      target_reps_max: beforeSet.targetRepsMax,
      target_load: beforeSet.targetLoad,
      target_duration_seconds: beforeSet.targetDurationSeconds,
      target_distance: beforeSet.targetDistance,
      target_pace: beforeSet.targetPace,
      created_at: liveSet.created_at,
      updated_at: beforeSet.updatedAt,
      deleted_at: beforeSet.deletedAt,
    });
  }

  return computeExerciseSnapshotHash(snap.exercise, reconstructedSets) === effectiveExpectedHash;
}

async function revalidatePartialWorkoutRoutineCreation(
  item: ProposedActionItem,
  progress: Extract<ItemStepProgress, { kind: 'create_workout_routine' }>,
  createdRefs: Map<string, string>,
): Promise<boolean> {
  if (!progress.routineId) return true;
  const snap = await readWorkoutRoutineSnapshot(progress.routineId);
  if (!snap || snap.routine.deleted_at !== null) return false;
  if (progress.lastRoutineStateHash) {
    const currentHash = await computeTargetStateHash(
      {
        ...item,
        kind: 'add_workout_exercises',
        payload: { routineId: progress.routineId },
      },
      createdRefs,
    );
    return currentHash === progress.lastRoutineStateHash;
  }
  const expectedName = asStr(item.payload.name).trim();
  const expectedDescription =
    typeof item.payload.description === 'string' ? item.payload.description.trim() : '';
  if (
    snap.routine.name !== expectedName ||
    (snap.routine.description ?? '') !== expectedDescription
  ) {
    return false;
  }
  const activeExercises = snap.exercises.filter((e) => e.deleted_at === null);
  if (activeExercises.length !== progress.exercises.length) return false;
  const expectedExerciseIds = new Set(progress.exercises.map((e) => e.exerciseId));
  for (const exProg of progress.exercises) {
    if (!activeExercises.some((e) => e.id === exProg.exerciseId)) return false;
    const activeSets = snap.sets.filter(
      (s) => s.exercise_id === exProg.exerciseId && s.deleted_at === null,
    );
    if (activeSets.length !== exProg.setsCreated) return false;
  }
  return activeExercises.every((e) => expectedExerciseIds.has(e.id));
}

async function revalidatePartialAddWorkoutExercises(
  item: ProposedActionItem,
  progress: Extract<ItemStepProgress, { kind: 'add_workout_exercises' }>,
  createdRefs: Map<string, string>,
  expectedStateHash?: string | null,
): Promise<boolean> {
  const snap = await readWorkoutRoutineSnapshot(progress.routineId);
  if (!snap || snap.routine.deleted_at !== null) return false;
  if (progress.lastRoutineStateHash) {
    const currentHash = await computeTargetStateHash(item, createdRefs);
    return currentHash === progress.lastRoutineStateHash;
  }
  const createdExerciseIds = new Set(progress.exercises.map((e) => e.exerciseId));
  for (const exProg of progress.exercises) {
    if (!snap.exercises.some((e) => e.id === exProg.exerciseId && e.deleted_at === null)) {
      return false;
    }
    const activeSets = snap.sets.filter(
      (s) => s.exercise_id === exProg.exerciseId && s.deleted_at === null,
    );
    if (activeSets.length !== exProg.setsCreated) return false;
  }
  const effectiveExpectedHash = expectedStateHash ?? item.expectedStateHash;
  if (!effectiveExpectedHash) return true;
  if (!progress.beforeRoutineUpdatedAt) return false;
  const priorExercises = snap.exercises.filter((e) => !createdExerciseIds.has(e.id));
  const priorSets = snap.sets.filter((s) => !createdExerciseIds.has(s.exercise_id));
  const reconstructedHash = computeWorkoutRoutineSnapshotHash(
    { ...snap.routine, updated_at: progress.beforeRoutineUpdatedAt },
    priorExercises,
    priorSets,
  );
  return reconstructedHash === effectiveExpectedHash;
}

type NormalizedAssistantSetInput = {
  activeSeconds: number;
  restSeconds: number;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  targetLoad?: number | null;
  targetDurationSeconds?: number | null;
  targetDistance?: number | null;
  targetPace?: number | null;
};

type ResolvedAssistantExerciseSpec = {
  catalogExerciseId: string | null;
  modality: WorkoutModality;
  unilateral: boolean;
  supportsExternalLoad: boolean;
  sets: NormalizedAssistantSetInput[];
};

function finiteNonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function finitePositiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1
    ? Math.round(value)
    : null;
}

function normalizeExplicitModality(raw: unknown): WorkoutModality | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'strength' || trimmed === 'weighted_strength') return 'weighted_strength';
  if (trimmed === 'bodyweight' || trimmed === 'timed' || trimmed === 'cardio') return trimmed;
  return null;
}

function resolveAssistantWorkoutExercise(
  ex: Record<string, unknown>,
  exName: string,
): ResolvedAssistantExerciseSpec {
  const explicitCatalogId =
    typeof ex.catalogExerciseId === 'string' && ex.catalogExerciseId.trim()
      ? ex.catalogExerciseId.trim()
      : typeof ex.builtInExerciseId === 'string' && ex.builtInExerciseId.trim()
        ? ex.builtInExerciseId.trim()
        : null;
  const matchedBuiltIn =
    (explicitCatalogId ? getBuiltInExercise(explicitCatalogId) : null) ??
    findBuiltInExerciseByName(exName);

  const rawSetObjects = Array.isArray(ex.sets)
    ? ex.sets
        .filter(
          (s): s is Record<string, unknown> =>
            Boolean(s) && typeof s === 'object' && !Array.isArray(s),
        )
        .slice(0, 10)
    : null;

  const topReps = finitePositiveInt(ex.reps ?? ex.targetRepsMin ?? ex.targetRepsMax);
  const topLoad = finiteNonNegative(ex.load ?? ex.weightKg ?? ex.weight ?? ex.targetLoad);
  const topDuration = finiteNonNegative(
    ex.durationSeconds ?? ex.duration ?? ex.targetDurationSeconds,
  );
  const topDistance = finiteNonNegative(ex.distance ?? ex.targetDistance);
  const topPace = finiteNonNegative(ex.pace ?? ex.targetPace);
  const topRest = finiteNonNegative(ex.restSeconds ?? ex.rest);

  const hasSetReps =
    rawSetObjects?.some(
      (s) => finitePositiveInt(s.reps ?? s.targetRepsMin ?? s.targetRepsMax) !== null,
    ) ?? false;
  const hasSetDuration =
    rawSetObjects?.some(
      (s) => finiteNonNegative(s.durationSeconds ?? s.duration ?? s.targetDurationSeconds) !== null,
    ) ?? false;
  const hasSetDistanceOrPace =
    rawSetObjects?.some(
      (s) =>
        finiteNonNegative(s.distance ?? s.targetDistance) !== null ||
        finiteNonNegative(s.pace ?? s.targetPace) !== null,
    ) ?? false;
  const hasSetLoad =
    rawSetObjects?.some((s) => {
      const val = finiteNonNegative(s.load ?? s.weightKg ?? s.weight ?? s.targetLoad);
      if (val === null) return false;
      if (val > 0) return true;
      return (
        !hasSetDuration && !hasSetDistanceOrPace && topDuration === null && topDistance === null
      );
    }) ?? false;

  const hasReps = topReps !== null || hasSetReps;
  const hasDuration = topDuration !== null || hasSetDuration;
  const hasDistanceOrPace = topDistance !== null || topPace !== null || hasSetDistanceOrPace;
  const hasLoad =
    hasSetLoad || (topLoad !== null && (topLoad > 0 || (!hasDuration && !hasDistanceOrPace)));

  const explicitModality = normalizeExplicitModality(ex.modality);
  const modality: WorkoutModality =
    explicitModality ??
    matchedBuiltIn?.modality ??
    (hasReps || hasLoad
      ? 'weighted_strength'
      : hasDistanceOrPace
        ? 'cardio'
        : hasDuration
          ? 'timed'
          : 'weighted_strength');

  const unilateral =
    matchedBuiltIn?.unilateral ?? (typeof ex.unilateral === 'boolean' ? ex.unilateral : false);
  const supportsExternalLoad = matchedBuiltIn
    ? exerciseSupportsExternalLoad(matchedBuiltIn)
    : modality === 'weighted_strength' || (modality === 'bodyweight' && hasLoad);

  const isTimedOrCardio = modality === 'timed' || modality === 'cardio';
  const sets: NormalizedAssistantSetInput[] = [];

  if (rawSetObjects && rawSetObjects.length > 0) {
    for (const sObj of rawSetObjects) {
      const restSeconds = Math.min(
        1800,
        Math.max(0, Math.round(finiteNonNegative(sObj.restSeconds ?? sObj.rest) ?? topRest ?? 60)),
      );
      if (isTimedOrCardio) {
        const dur =
          finiteNonNegative(sObj.durationSeconds ?? sObj.duration ?? sObj.targetDurationSeconds) ??
          topDuration;
        const dist = finiteNonNegative(sObj.distance ?? sObj.targetDistance) ?? topDistance;
        const pace = finiteNonNegative(sObj.pace ?? sObj.targetPace) ?? topPace;
        const activeSeconds = Math.min(
          3600,
          Math.max(5, Math.round(dur ?? finiteNonNegative(sObj.activeSeconds) ?? 45)),
        );
        sets.push({
          activeSeconds,
          restSeconds,
          targetDurationSeconds: dur !== null ? Math.round(dur) : activeSeconds,
          ...(dist !== null ? { targetDistance: dist } : {}),
          ...(pace !== null ? { targetPace: pace } : {}),
        });
      } else {
        const repsMin = finitePositiveInt(sObj.targetRepsMin ?? sObj.reps) ?? topReps ?? 10;
        const repsMax = finitePositiveInt(sObj.targetRepsMax ?? sObj.reps) ?? topReps ?? repsMin;
        const loadVal =
          finiteNonNegative(sObj.targetLoad ?? sObj.load ?? sObj.weightKg ?? sObj.weight) ??
          topLoad ??
          0;
        const activeSeconds = Math.min(
          3600,
          Math.max(5, Math.round(finiteNonNegative(sObj.activeSeconds) ?? 45)),
        );
        sets.push({
          activeSeconds,
          restSeconds,
          targetRepsMin: Math.min(repsMin, repsMax),
          targetRepsMax: Math.max(repsMin, repsMax),
          targetLoad: supportsExternalLoad ? loadVal : null,
        });
      }
    }
  } else {
    const setsCount =
      typeof ex.sets === 'number' && ex.sets >= 1 ? Math.min(10, Math.round(ex.sets)) : 3;
    const restSeconds = Math.min(1800, Math.max(0, Math.round(topRest ?? 60)));
    for (let s = 0; s < setsCount; s += 1) {
      if (isTimedOrCardio) {
        const dur = topDuration !== null ? Math.round(topDuration) : 45;
        const activeSeconds = Math.min(3600, Math.max(5, dur));
        sets.push({
          activeSeconds,
          restSeconds,
          targetDurationSeconds: dur,
          ...(topDistance !== null ? { targetDistance: topDistance } : {}),
          ...(topPace !== null ? { targetPace: topPace } : {}),
        });
      } else {
        const reps = topReps ?? 10;
        const load = topLoad ?? 0;
        sets.push({
          activeSeconds: 45,
          restSeconds,
          targetRepsMin: reps,
          targetRepsMax: reps,
          targetLoad: supportsExternalLoad ? load : null,
        });
      }
    }
  }

  return {
    catalogExerciseId: matchedBuiltIn?.id ?? null,
    modality,
    unilateral,
    supportsExternalLoad,
    sets,
  };
}

async function createAssistantWorkoutExercises(input: {
  routineId: string;
  baseSortOrder: number;
  exercises: Record<string, unknown>[];
  progressExercises: WorkoutExerciseStepProgress[];
  onFirstExerciseCreated?: () => void;
  checkpoint: () => Promise<void>;
}): Promise<number> {
  let processed = 0;
  for (let i = 0; i < input.exercises.length; i += 1) {
    const ex = input.exercises[i];
    const exName = asStr(ex.name).trim();
    if (!exName) continue;
    const resolved = resolveAssistantWorkoutExercise(ex, exName);
    let exProg = input.progressExercises.find((e) => e.exerciseIndex === i);
    if (!exProg) {
      const exerciseId = await addExercise({
        routineId: input.routineId,
        name: exName,
        sortOrder: input.baseSortOrder + i + 1,
        catalogExerciseId: resolved.catalogExerciseId,
        modality: resolved.modality,
        unilateral: resolved.unilateral,
        supportsExternalLoad: resolved.supportsExternalLoad,
      });
      exProg = { exerciseIndex: i, exerciseId, setsCreated: 0 };
      input.progressExercises.push(exProg);
      input.onFirstExerciseCreated?.();
      await input.checkpoint();
    }
    for (let s = exProg.setsCreated; s < resolved.sets.length; s += 1) {
      await addSet({
        exerciseId: exProg.exerciseId,
        ...resolved.sets[s],
      });
      exProg.setsCreated = s + 1;
      await input.checkpoint();
    }
    processed += 1;
  }
  return processed;
}

async function executeSingleItem(
  item: ProposedActionItem,
  ctx: BatchExecutionContext,
  createdRefs: Map<string, string>,
  ledgerEntry: DurableExecutionLedgerEntry,
  checkpoint: () => Promise<void>,
): Promise<ExecutedItemOutcome> {
  const p = item.payload;
  try {
    switch (item.kind) {
      case 'create_todo': {
        const title = asStr(p.title).trim();
        if (!title) throw new Error('Task title is required.');
        const notes = typeof p.notes === 'string' ? p.notes.trim() : '';
        const dueDateCheck = validateDateKeyField(p.dueDate, 'dueDate', { allowEmptyClear: true });
        if (!dueDateCheck.ok) throw new Error(dueDateCheck.error);
        const dueDate = dueDateCheck.value ?? null;
        const priorityCheck = validateTodoPriorityInput(p.priority, 'normal');
        if (!priorityCheck.ok) throw new Error(priorityCheck.error);
        const priority = priorityCheck.value ?? 'normal';
        const existingProg = ledgerEntry.itemProgress[item.itemId];
        let todoId =
          existingProg?.kind === 'create_todo' && existingProg.todoId ? existingProg.todoId : '';
        if (!todoId) {
          todoId = await addTodo({ title, notes, dueDate, priority });
          ledgerEntry.itemProgress[item.itemId] = {
            kind: 'create_todo',
            todoId,
            committedTitle: title,
            committedNotes: notes,
            committedDueDate: dueDate,
            committedPriority: priority,
            committedCompleted: 0,
          };
          if (typeof p.refKey === 'string' && p.refKey.trim()) {
            createdRefs.set(p.refKey, todoId);
            ledgerEntry.createdRefs[p.refKey] = todoId;
          }
          await checkpoint();
        } else if (typeof p.refKey === 'string' && p.refKey.trim()) {
          createdRefs.set(p.refKey, todoId);
          ledgerEntry.createdRefs[p.refKey] = todoId;
        }
        const created = await readTodoRow(todoId);
        if (!created || created.deleted_at) {
          throw new Error('Created task no longer exists.');
        }
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Created task "${title}"${dueDate ? ` (due ${dueDate})` : ''}.`,
          section: 'todos',
          undo: {
            kind: 'delete_todo',
            todoId,
            ...(created
              ? {
                  expectedUpdatedAt: created.updated_at,
                  expectedTitle: created.title,
                  expectedNotes: created.notes ?? null,
                  expectedDueDate: created.due_date ?? null,
                  expectedPriority: created.priority,
                  expectedCompleted: created.completed,
                }
              : {}),
          },
        };
      }
      case 'complete_todo': {
        const rawTodoId = asStr(p.todoId).trim();
        const todoId = createdRefs.get(rawTodoId) ?? rawTodoId;
        if (!todoId) throw new Error('Task ID is required.');
        const existingProg = ledgerEntry.itemProgress[item.itemId];
        let wasAlreadyCompleted = false;
        if (existingProg?.kind === 'complete_todo' && existingProg.todoId === todoId) {
          wasAlreadyCompleted = existingProg.wasAlreadyCompleted;
        } else {
          const existingTodo = await readTodoRow(todoId);
          if (!existingTodo || existingTodo.deleted_at) {
            throw new Error('Task no longer exists.');
          }
          wasAlreadyCompleted = existingTodo.completed === 1;
          const beforeTodo = toTodoSnapshot(existingTodo);
          const completeResult = await completeTodo(todoId);
          if (completeResult.noop || completeResult.completed !== 1) {
            throw new Error('Task no longer exists.');
          }
          ledgerEntry.itemProgress[item.itemId] = {
            kind: 'complete_todo',
            todoId,
            wasAlreadyCompleted,
            beforeTodo,
          };
          await checkpoint();
        }
        const completedRow = await readTodoRow(todoId);
        if (!completedRow || completedRow.deleted_at || completedRow.completed !== 1) {
          throw new Error('Task could not be completed.');
        }
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Completed task "${asStr(p.title, completedRow.title || todoId)}".`,
          section: 'todos',
          ...(!wasAlreadyCompleted
            ? {
                undo: {
                  kind: 'uncomplete_todo',
                  todoId,
                  expectedUpdatedAt: completedRow.updated_at,
                  expectedTitle: completedRow.title,
                  expectedNotes: completedRow.notes ?? null,
                  expectedDueDate: completedRow.due_date ?? null,
                  expectedPriority: completedRow.priority,
                  expectedCompleted: completedRow.completed,
                },
              }
            : {}),
        };
      }
      case 'edit_todo':
      case 'reschedule_todo': {
        const rawTodoId = asStr(p.todoId).trim();
        const todoId = createdRefs.get(rawTodoId) ?? rawTodoId;
        if (!todoId) throw new Error('Task ID is required.');
        const existingProg = ledgerEntry.itemProgress[item.itemId];
        if (!(existingProg?.kind === 'update_todo' && existingProg.todoId === todoId)) {
          const existingTodo = await readTodoRow(todoId);
          if (!existingTodo || existingTodo.deleted_at) {
            throw new Error('Task no longer exists.');
          }
          const beforeTodo = toTodoSnapshot(existingTodo);
          if (p.title !== undefined && (typeof p.title !== 'string' || !p.title.trim())) {
            throw new Error('Task title must be a non-empty string.');
          }
          if (p.notes !== undefined && typeof p.notes !== 'string') {
            throw new Error('Task notes must be a string.');
          }
          const dueDateCheck = validateDateKeyField(p.dueDate, 'dueDate', {
            allowEmptyClear: true,
          });
          if (!dueDateCheck.ok) throw new Error(dueDateCheck.error);
          const priorityCheck = validateTodoPriorityInput(p.priority);
          if (!priorityCheck.ok) throw new Error(priorityCheck.error);
          if (
            p.title === undefined &&
            p.notes === undefined &&
            p.dueDate === undefined &&
            p.priority === undefined
          ) {
            throw new Error('Specify at least one task field to update.');
          }
          const nextTitle =
            typeof p.title === 'string' && p.title.trim() ? p.title.trim() : existingTodo.title;
          const nextNotes = typeof p.notes === 'string' ? p.notes : (existingTodo.notes ?? '');
          const nextDueDate =
            p.dueDate !== undefined
              ? (dueDateCheck.value ?? null)
              : (existingTodo.due_date ?? null);
          const nextPriority: TodoPriority = priorityCheck.value ?? existingTodo.priority;
          await updateTodo(todoId, {
            ...(typeof p.title === 'string' && p.title.trim() ? { title: p.title.trim() } : {}),
            ...(typeof p.notes === 'string' ? { notes: p.notes } : {}),
            ...(p.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
            ...(priorityCheck.value !== undefined ? { priority: priorityCheck.value } : {}),
          });
          ledgerEntry.itemProgress[item.itemId] = {
            kind: 'update_todo',
            todoId,
            beforeTodo,
            expectedTitle: nextTitle,
            expectedNotes: nextNotes,
            expectedDueDate: nextDueDate,
            expectedPriority: nextPriority,
          };
          await checkpoint();
        }
        const updatedTodo = await readTodoRow(todoId);
        if (!updatedTodo || updatedTodo.deleted_at) {
          throw new Error('Task no longer exists.');
        }
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary:
            item.kind === 'reschedule_todo'
              ? `Rescheduled task to ${asStr(p.dueDate, 'no due date')}.`
              : `Updated task "${asStr(p.title, todoId)}".`,
          section: 'todos',
        };
      }
      case 'create_habit': {
        const name = asStr(p.name).trim();
        if (!name) throw new Error('Habit name is required.');
        const targetCheck = validateHabitTargetPerDay(p.targetPerDay, 1);
        if (!targetCheck.ok) throw new Error(targetCheck.error);
        const targetPerDay = targetCheck.value ?? 1;
        const categoryCheck = validateHabitCategoryInput(p.category, 'anytime');
        if (!categoryCheck.ok) throw new Error(categoryCheck.error);
        const category: HabitCategory = categoryCheck.value ?? 'anytime';
        const unit = typeof p.unit === 'string' && p.unit.trim() ? p.unit.trim() : null;
        const weekdaysCheck = validateHabitWeekdaysInput(p.weekdays);
        if (!weekdaysCheck.ok) throw new Error(weekdaysCheck.error);
        const weekdays = weekdaysCheck.value;
        const habitId = await addHabit(
          name,
          targetPerDay,
          category,
          typeof p.icon === 'string' ? (p.icon as HabitIcon) : DEFAULT_HABIT_ICON,
          typeof p.color === 'string' ? p.color : DEFAULT_HABIT_COLOR,
          weekdays,
          null,
          null,
          null,
          unit,
        );
        if (typeof p.refKey === 'string' && p.refKey.trim()) {
          createdRefs.set(p.refKey, habitId);
          ledgerEntry.createdRefs[p.refKey] = habitId;
        }
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Created habit "${name}" (${targetPerDay}${unit ? ` ${unit}` : ''}/day).`,
          section: 'habits',
        };
      }
      case 'log_habit_progress': {
        const rawHabitId = asStr(p.habitId).trim();
        const habitId = createdRefs.get(rawHabitId) ?? rawHabitId;
        if (!habitId) throw new Error('Habit ID is required.');
        const dateKeyCheck = validateDateKeyField(p.dateKey, 'dateKey');
        if (!dateKeyCheck.ok) throw new Error(dateKeyCheck.error);
        const dateKey = dateKeyCheck.value ?? toDateKey();
        if (p.delta !== undefined && p.delta !== null) {
          if (typeof p.delta !== 'number' || !Number.isFinite(p.delta)) {
            throw new Error('Habit progress delta must be a number between 1 and 99.');
          }
        }
        const rawDelta =
          typeof p.delta === 'number' && Number.isFinite(p.delta) ? Math.round(p.delta) : 1;
        if (rawDelta < 1 || rawDelta > 99) {
          throw new Error('Habit progress delta must be between 1 and 99.');
        }
        const count = rawDelta;

        const preCheck = await readHabitAndCompletion(habitId, dateKey);
        if (!preCheck.habit || preCheck.habit.deleted_at) {
          throw new Error('Habit no longer exists.');
        }
        if ((preCheck.habit.status ?? 'active') !== 'active') {
          throw new Error(
            `Habit "${preCheck.habit.name}" is ${preCheck.habit.status === 'archived' ? 'archived' : 'paused'} and cannot be logged.`,
          );
        }

        const existingProg = ledgerEntry.itemProgress[item.itemId];
        const progress: Extract<ItemStepProgress, { kind: 'log_habit_progress' }> =
          existingProg &&
          existingProg.kind === 'log_habit_progress' &&
          existingProg.habitId === habitId &&
          existingProg.dateKey === dateKey
            ? existingProg
            : {
                kind: 'log_habit_progress',
                habitId,
                dateKey,
                appliedDelta: 0,
              };

        const initialAppliedDelta = progress.appliedDelta;
        let prevCount = preCheck.completion?.count ?? 0;
        let appliedThisRun = 0;

        for (let i = progress.appliedDelta; i < count; i += 1) {
          const incRes = await incrementHabit(habitId, dateKey);
          if (incRes.count <= prevCount) {
            break;
          }
          prevCount = incRes.count;
          appliedThisRun += 1;
          progress.appliedDelta += 1;
          progress.lastCount = incRes.count;
          try {
            const afterInc = await readHabitAndCompletion(habitId, dateKey);
            progress.lastCompletionUpdatedAt = afterInc.completion?.updated_at ?? null;
            progress.lastHabitUpdatedAt = afterInc.habit?.updated_at ?? preCheck.habit.updated_at;
          } catch {
            progress.lastCompletionUpdatedAt = undefined;
            progress.lastHabitUpdatedAt = preCheck.habit.updated_at;
          }
          ledgerEntry.itemProgress[item.itemId] = progress;
          await checkpoint();
        }

        const reachedBinaryCapPrior =
          preCheck.habit.target_per_day === 1 && initialAppliedDelta > 0 && prevCount >= 1;
        if (
          progress.appliedDelta === 0 ||
          (!reachedBinaryCapPrior &&
            appliedThisRun === 0 &&
            (initialAppliedDelta === 0 || progress.appliedDelta < count))
        ) {
          if (preCheck.habit.target_per_day === 1 && prevCount >= 1) {
            throw new Error(`Habit "${preCheck.habit.name}" is already completed for ${dateKey}.`);
          }
          throw new Error(
            `Could not log progress for habit "${preCheck.habit.name}" on ${dateKey}.`,
          );
        }

        const { habit, completion } = await readHabitAndCompletion(habitId, dateKey);
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Logged +${progress.appliedDelta} for habit "${asStr(p.habitName, habit?.name ?? habitId)}".`,
          section: 'habits',
          undo: {
            kind: 'reverse_habit_increment',
            habitId,
            dateKey,
            delta: progress.appliedDelta,
            expectedCount: completion?.count ?? 0,
            ...(habit ? { expectedHabitUpdatedAt: habit.updated_at } : {}),
            expectedCompletionUpdatedAt: completion?.updated_at ?? null,
          },
        };
      }
      case 'edit_habit_schedule': {
        const rawHabitId = asStr(p.habitId).trim();
        const habitId = createdRefs.get(rawHabitId) ?? rawHabitId;
        if (!habitId) throw new Error('Habit ID is required.');
        if (p.name !== undefined && (typeof p.name !== 'string' || !p.name.trim())) {
          throw new Error('Habit name must be a non-empty string.');
        }
        const targetCheck = validateHabitTargetPerDay(p.targetPerDay);
        if (!targetCheck.ok) throw new Error(targetCheck.error);
        const categoryCheck = validateHabitCategoryInput(p.category);
        if (!categoryCheck.ok) throw new Error(categoryCheck.error);
        const weekdaysCheck = validateHabitWeekdaysInput(p.weekdays);
        if (!weekdaysCheck.ok) throw new Error(weekdaysCheck.error);
        if (
          p.name === undefined &&
          p.targetPerDay === undefined &&
          p.category === undefined &&
          p.weekdays === undefined &&
          p.reminderTime === undefined
        ) {
          throw new Error('Specify at least one habit field to update.');
        }
        const habits = await listHabits();
        const existing = habits.find((h) => h.id === habitId && !h.deleted_at);
        if (!existing) throw new Error('Habit no longer exists.');
        const nextName =
          typeof p.name === 'string' && p.name.trim() ? p.name.trim() : existing.name;
        const nextTarget = targetCheck.value ?? existing.target_per_day;
        const nextCategory: HabitCategory = categoryCheck.value ?? existing.category;
        const nextWeekdays = weekdaysCheck.value;
        await updateHabit(habitId, {
          name: nextName,
          targetPerDay: nextTarget,
          category: nextCategory,
          icon: existing.icon,
          color: existing.color,
          weekdays: nextWeekdays,
          reminderTime:
            p.reminderTime !== undefined
              ? typeof p.reminderTime === 'string'
                ? p.reminderTime
                : null
              : existing.reminder_time,
        });
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Updated schedule for "${nextName}".`,
          section: 'habits',
        };
      }
      case 'create_workout_routine': {
        const name = asStr(p.name).trim();
        if (!name) throw new Error('Routine name is required.');
        const description = typeof p.description === 'string' ? p.description.trim() : '';
        const exercisesCheck = validateWorkoutExercisesPayload(p.exercises, false);
        if (!exercisesCheck.ok) throw new Error(exercisesCheck.error);
        const exercises = exercisesCheck.exercises;

        const existingProg = ledgerEntry.itemProgress[item.itemId];
        const progress: Extract<ItemStepProgress, { kind: 'create_workout_routine' }> =
          existingProg && existingProg.kind === 'create_workout_routine'
            ? existingProg
            : {
                kind: 'create_workout_routine',
                exercises: [],
              };

        let routineId = progress.routineId;
        if (routineId) {
          const currentRoutines = await listRoutines();
          if (!currentRoutines.some((r) => r.id === routineId)) {
            throw new Error('Workout routine was deleted before retry could finish.');
          }
        }
        const computeRoutineHash = async (rid: string): Promise<string> =>
          computeTargetStateHash(
            {
              ...item,
              kind: 'add_workout_exercises',
              payload: { routineId: rid },
            },
            createdRefs,
          );
        if (!routineId) {
          routineId = await addRoutine(name, description);
          progress.routineId = routineId;
          progress.lastRoutineStateHash = undefined;
          ledgerEntry.itemProgress[item.itemId] = progress;
          if (typeof p.refKey === 'string' && p.refKey.trim()) {
            createdRefs.set(p.refKey, routineId);
            ledgerEntry.createdRefs[p.refKey] = routineId;
          }
          try {
            progress.lastRoutineStateHash = await computeRoutineHash(routineId);
          } catch {
            progress.lastRoutineStateHash = undefined;
          }
          await checkpoint();
        } else {
          ledgerEntry.itemProgress[item.itemId] = progress;
          if (typeof p.refKey === 'string' && p.refKey.trim()) {
            createdRefs.set(p.refKey, routineId);
            ledgerEntry.createdRefs[p.refKey] = routineId;
          }
        }

        const activeRoutineId = routineId;
        const createdCount = await createAssistantWorkoutExercises({
          routineId: activeRoutineId,
          baseSortOrder: 0,
          exercises,
          progressExercises: progress.exercises,
          checkpoint: async () => {
            try {
              progress.lastRoutineStateHash = await computeRoutineHash(activeRoutineId);
            } catch {
              // Never retain an outdated hash after a committed sub-write; structural
              // revalidation covers retries when the snapshot read transiently fails.
              progress.lastRoutineStateHash = undefined;
            }
            await checkpoint();
          },
        });
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Created workout routine "${name}"${createdCount > 0 ? ` with ${createdCount} exercise${createdCount === 1 ? '' : 's'}` : ''}.`,
          section: 'workout',
        };
      }
      case 'add_workout_exercises': {
        const rawRoutineId = asStr(p.routineId).trim();
        const routineId = createdRefs.get(rawRoutineId) ?? rawRoutineId;
        if (!routineId) throw new Error('Routine ID is required.');
        const exercisesCheck = validateWorkoutExercisesPayload(p.exercises, true);
        if (!exercisesCheck.ok) throw new Error(exercisesCheck.error);
        const exercises = exercisesCheck.exercises;

        const existingProg = ledgerEntry.itemProgress[item.itemId];
        let progress: Extract<ItemStepProgress, { kind: 'add_workout_exercises' }>;
        if (
          existingProg &&
          existingProg.kind === 'add_workout_exercises' &&
          existingProg.routineId === routineId &&
          existingProg.exercises.length > 0
        ) {
          progress = existingProg;
        } else {
          const [existingExercises, beforeSnap] = await Promise.all([
            listExercises(routineId),
            readWorkoutRoutineSnapshot(routineId),
          ]);
          progress = {
            kind: 'add_workout_exercises',
            routineId,
            baseSortOrder: existingExercises.length,
            ...(beforeSnap ? { beforeRoutineUpdatedAt: beforeSnap.routine.updated_at } : {}),
            exercises: [],
          };
        }

        const added = await createAssistantWorkoutExercises({
          routineId: progress.routineId,
          baseSortOrder: progress.baseSortOrder,
          exercises,
          progressExercises: progress.exercises,
          onFirstExerciseCreated: () => {
            ledgerEntry.itemProgress[item.itemId] = progress;
          },
          checkpoint: async () => {
            try {
              progress.lastRoutineStateHash = await computeTargetStateHash(item, createdRefs);
            } catch {
              // Never retain an outdated hash after a committed sub-write.
              progress.lastRoutineStateHash = undefined;
            }
            await checkpoint();
          },
        });
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Added ${added} exercise${added === 1 ? '' : 's'} to routine.`,
          section: 'workout',
        };
      }
      case 'modify_workout_sets': {
        const rawExerciseId = asStr(p.exerciseId).trim();
        const exerciseId = createdRefs.get(rawExerciseId) ?? rawExerciseId;
        if (!exerciseId) throw new Error('Exercise ID is required.');
        const initialSnap = await readRoutineExerciseSnapshot(exerciseId);
        if (!initialSnap || initialSnap.exercise.deleted_at) {
          throw new Error('Exercise no longer exists.');
        }
        if (initialSnap.sets.length === 0) {
          throw new Error('No sets found for this exercise.');
        }
        const { targetReps, targetLoad, restSeconds } = resolveModifyWorkoutSetTargets(p);

        const existingProg = ledgerEntry.itemProgress[item.itemId];
        const hasPriorProgress =
          existingProg &&
          existingProg.kind === 'modify_workout_sets' &&
          existingProg.exerciseId === exerciseId &&
          existingProg.updatedSetIds.length > 0 &&
          existingProg.beforeSets.length > 0;
        const progress: Extract<ItemStepProgress, { kind: 'modify_workout_sets' }> =
          hasPriorProgress
            ? {
                kind: 'modify_workout_sets',
                exerciseId: existingProg.exerciseId,
                beforeSets: existingProg.beforeSets,
                updatedSetIds: [...existingProg.updatedSetIds],
                updatedSetUpdatedAt: existingProg.updatedSetUpdatedAt
                  ? { ...existingProg.updatedSetUpdatedAt }
                  : {},
                hasCommittedSubWrite: true,
              }
            : {
                kind: 'modify_workout_sets',
                exerciseId,
                beforeSets: initialSnap.sets.map(toWorkoutSetSnapshot),
                updatedSetIds: [],
                updatedSetUpdatedAt: {},
                hasCommittedSubWrite: false,
              };

        const recordProgress = async (): Promise<void> => {
          ledgerEntry.itemProgress[item.itemId] = progress;
          await checkpoint();
        };

        const updatedSetIdSet = new Set(progress.updatedSetIds);
        const setUpdates = {
          ...(targetReps !== undefined
            ? { targetRepsMin: targetReps, targetRepsMax: targetReps }
            : {}),
          ...(targetLoad !== undefined ? { targetLoad } : {}),
          ...(restSeconds !== undefined ? { restSeconds } : {}),
        };

        for (const setRow of initialSnap.sets) {
          if (updatedSetIdSet.has(setRow.id)) {
            continue;
          }
          await recordProgress();
          await updateSetPrescription(setRow.id, setUpdates);
          // Checkpoint the committed set mutation BEFORE the fallible post-write read so a
          // subsequent read error never causes retry to misclassify our own write as stale.
          progress.updatedSetIds.push(setRow.id);
          updatedSetIdSet.add(setRow.id);
          progress.hasCommittedSubWrite = true;
          await recordProgress();
          const refreshedSet = await readRoutineExerciseSetRow(setRow.id);
          if (refreshedSet) {
            progress.updatedSetUpdatedAt = {
              ...(progress.updatedSetUpdatedAt ?? {}),
              [setRow.id]: refreshedSet.updated_at,
            };
            await recordProgress();
          }
        }

        const afterSnap = await readRoutineExerciseSnapshot(exerciseId);
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Updated ${initialSnap.sets.length} set${initialSnap.sets.length === 1 ? '' : 's'}.`,
          section: 'workout',
          ...(afterSnap
            ? {
                undo: {
                  kind: 'restore_workout_sets',
                  exerciseId,
                  beforeSets: progress.beforeSets,
                  afterSets: afterSnap.sets.map(toWorkoutSetSnapshot),
                  expectedExerciseUpdatedAt: afterSnap.exercise.updated_at,
                },
              }
            : {}),
        };
      }
      case 'start_focus_session': {
        const durationCheck = validateFocusDurationMinutes(p.durationMinutes);
        if (!durationCheck.ok) {
          throw new Error(durationCheck.error);
        }
        const durationMinutes = durationCheck.value;
        if (!ctx.startFocusSession) {
          throw new Error('Open the Focus timer to start a live focus session.');
        }
        const res = await ctx.startFocusSession(durationMinutes);
        if (res.outcome === 'conflict' || res.outcome === 'failed') {
          throw new Error(res.message);
        }
        emitSectionRefresh(['pomodoro']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Started a ${durationMinutes}-minute focus session.`,
          section: 'pomodoro',
        };
      }
      case 'log_nutrition_entry': {
        const foodName = asStr(p.foodName).trim();
        if (!foodName) throw new Error('Food name is required.');
        if (typeof p.calories !== 'number' || !Number.isFinite(p.calories) || p.calories < 0) {
          throw new Error('Calories must be a non-negative number.');
        }
        const calories = Math.round(p.calories);
        const parseNonNegMacro = (raw: unknown, label: string): number => {
          if (raw === undefined || raw === null) return 0;
          if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
            throw new Error(`${label} must be a non-negative number.`);
          }
          return raw;
        };
        const protein = parseNonNegMacro(p.protein, 'Protein');
        const carbs = parseNonNegMacro(p.carbs, 'Carbs');
        const fats = parseNonNegMacro(p.fats, 'Fats');
        const fiber = parseNonNegMacro(p.fiber, 'Fiber');
        const mealTypeCheck = validateMealTypeInput(p.mealType);
        if (!mealTypeCheck.ok) throw new Error(mealTypeCheck.error);
        const mealType: MealType = mealTypeCheck.value;
        const consumedOnCheck = validateDateKeyField(p.consumedOn, 'consumedOn');
        if (!consumedOnCheck.ok) throw new Error(consumedOnCheck.error);
        const consumedOn = consumedOnCheck.value ?? toDateKey();
        const existingProg = ledgerEntry.itemProgress[item.itemId];
        const resumedEntryId =
          existingProg?.kind === 'log_nutrition_entry' && existingProg.entryId
            ? existingProg.entryId
            : '';
        let entryId = resumedEntryId;
        if (!entryId) {
          entryId = await addCalorieEntry({
            foodName,
            calories,
            protein,
            carbs,
            fats,
            fiber,
            mealType,
            consumedOn,
          });
          ledgerEntry.itemProgress[item.itemId] = {
            kind: 'log_nutrition_entry',
            entryId,
            committedFoodName: foodName,
            committedCalories: calories,
            committedProtein: protein,
            committedCarbs: carbs,
            committedFats: fats,
            committedFiber: fiber,
            committedMealType: mealType,
            committedConsumedOn: consumedOn,
          };
          await checkpoint();
        }
        let createdEntry = await readCalorieEntryRow(entryId);
        if (resumedEntryId && (!createdEntry || createdEntry.deleted_at)) {
          throw new Error('Nutrition entry was deleted before confirmation could finish.');
        }
        if (
          resumedEntryId &&
          createdEntry &&
          !createdEntry.deleted_at &&
          (createdEntry.food_name !== foodName ||
            createdEntry.calories !== calories ||
            createdEntry.protein !== protein ||
            createdEntry.carbs !== carbs ||
            createdEntry.fats !== fats ||
            createdEntry.fiber !== fiber ||
            createdEntry.meal_type !== mealType ||
            createdEntry.consumed_on !== consumedOn)
        ) {
          await updateCalorieEntry(entryId, {
            foodName,
            calories,
            protein,
            carbs,
            fats,
            fiber,
            mealType,
            consumedOn,
          });
          const macrosAllZero = protein === 0 && carbs === 0 && fats === 0 && fiber === 0;
          const macrosUnchanged =
            createdEntry.protein === protein &&
            createdEntry.carbs === carbs &&
            createdEntry.fats === fats &&
            createdEntry.fiber === fiber;
          const reconciledCalories =
            macrosAllZero || macrosUnchanged
              ? calories
              : kcalFromMacros(protein, carbs, fats, fiber);
          ledgerEntry.itemProgress[item.itemId] = {
            kind: 'log_nutrition_entry',
            entryId,
            committedFoodName: foodName,
            committedCalories: reconciledCalories,
            committedProtein: protein,
            committedCarbs: carbs,
            committedFats: fats,
            committedFiber: fiber,
            committedMealType: mealType,
            committedConsumedOn: consumedOn,
          };
          await checkpoint();
          createdEntry = await readCalorieEntryRow(entryId);
        }
        const reportedFoodName = createdEntry?.food_name ?? foodName;
        const reportedCalories = createdEntry?.calories ?? calories;
        const reportedMealType = createdEntry?.meal_type ?? mealType;
        emitSectionRefresh(['calories']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Logged ${reportedFoodName} (${reportedCalories} kcal, ${reportedMealType}).`,
          section: 'calories',
          undo: {
            kind: 'delete_calorie_entry',
            entryId,
            ...(createdEntry
              ? {
                  expectedUpdatedAt: createdEntry.updated_at,
                  expectedFoodName: createdEntry.food_name,
                  expectedCalories: createdEntry.calories,
                  expectedProtein: createdEntry.protein,
                  expectedCarbs: createdEntry.carbs,
                  expectedFats: createdEntry.fats,
                  expectedFiber: createdEntry.fiber,
                  expectedMealType: createdEntry.meal_type,
                  expectedConsumedOn: createdEntry.consumed_on,
                }
              : {}),
          },
        };
      }
      case 'create_linked_action': {
        const sourceFeature = p.sourceFeature as LinkedActionFeature;
        const sourceEntityType = (asStr(p.sourceEntityType).trim() ||
          inferLinkedSourceEntityType(sourceFeature)) as LinkedActionSourceEntityType;
        const rawSourceId = asStr(p.sourceEntityId).trim();
        const sourceEntityId = createdRefs.get(rawSourceId) ?? rawSourceId;
        const triggerType = p.triggerType as LinkedActionTriggerType;
        const targetFeature = p.targetFeature as LinkedActionFeature;
        const targetEntityType =
          asStr(p.targetEntityType).trim() || inferLinkedTargetEntityType(targetFeature);
        const rawTargetId = asStr(p.targetEntityId).trim();
        const targetEntityId = createdRefs.get(rawTargetId) ?? rawTargetId;
        if (!sourceEntityId || !targetEntityId) {
          throw new Error('Both source and target items must exist before creating a link.');
        }
        if (
          targetFeature !== 'habits' &&
          targetFeature !== 'todos' &&
          targetFeature !== 'workout'
        ) {
          throw new Error(`Unsupported linked action target feature: ${String(targetFeature)}`);
        }
        const [sourceSnap, targetSnap] = await Promise.all([
          readLinkedActionEntitySnapshot(sourceEntityType, sourceEntityId),
          readLinkedActionEntitySnapshot(targetEntityType, targetEntityId),
        ]);
        if (sourceSnap.tracked && (!sourceSnap.exists || sourceSnap.deletedAt !== null)) {
          throw new Error('Source item no longer exists.');
        }
        if (targetSnap.tracked && (!targetSnap.exists || targetSnap.deletedAt !== null)) {
          throw new Error('Target item no longer exists.');
        }
        const existingRules = await listLinkedActionRulesForSourceEntity({
          feature: sourceFeature,
          entityType: sourceEntityType,
          entityId: sourceEntityId,
        });
        const existingSupported = existingRules.filter(
          (r): r is Extract<typeof r, { isUnsupported: false }> => !r.isUnsupported,
        );
        await replaceLinkedActionRulesForSourceEntity({
          feature: sourceFeature,
          entityType: sourceEntityType,
          entityId: sourceEntityId,
          rules: [
            ...existingSupported.map((r) => ({
              existingRuleId: r.id,
              triggerType: r.source.triggerType,
              target: r.target,
              status: r.status,
              directionPolicy: r.directionPolicy,
              bidirectionalGroupId: r.bidirectionalGroupId,
            })),
            {
              triggerType,
              target:
                targetFeature === 'habits'
                  ? {
                      feature: 'habits',
                      entityType: 'habit',
                      entityId: targetEntityId,
                      effect: {
                        kind: 'progress',
                        type: 'habit.increment',
                        amount: 1,
                        dateStrategy: 'source_date',
                      },
                    }
                  : targetFeature === 'workout'
                    ? {
                        feature: 'workout',
                        entityType: 'workout_routine',
                        entityId: targetEntityId,
                        effect: {
                          kind: 'log',
                          type: 'workout.log',
                          notes: null,
                        },
                      }
                    : {
                        feature: 'todos',
                        entityType: 'todo',
                        entityId: targetEntityId,
                        effect: {
                          kind: 'binary',
                          type: 'todo.complete',
                        },
                      },
              status: 'active',
            },
          ],
        });
        emitSectionRefresh(['overview']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          detailedStatus: 'succeeded',
          summary: `Created link: ${item.summary}`,
          section: 'overview',
        };
      }
      default:
        throw new Error(`Unsupported action kind: ${String(item.kind)}`);
    }
  } catch (err) {
    return {
      itemId: item.itemId,
      status: 'failed',
      detailedStatus: 'failed',
      summary: item.title,
      errorMessage: err instanceof Error ? err.message : 'Action failed.',
    };
  }
}

/**
 * Executes a confirmed single action or multi-action batch with:
 * - Synchronous atomic in-memory guard (`inMemoryInFlight`) before any `await`
 * - Durable, bounded (64-entry LRU) local-only ledger in `app_meta`
 * - Stale-confirmation state revalidation (`expectedStateHash`) covering target & child rows
 * - Multi-step sub-write checkpointing & `createdRefs` restoration across partial failures/reloads
 * - Honest per-item & batch status reporting
 */
export async function executeConfirmedBatch(input: {
  executionToken: string;
  items: (ProposedActionItem & { status?: 'pending' | 'succeeded' | 'failed' | 'skipped' })[];
  isRetryOfPartialFailure?: boolean;
  context?: BatchExecutionContext;
}): Promise<BatchExecutionResult> {
  // 1. Atomic synchronous in-memory guard BEFORE any await (eliminates Promise.all race).
  if (inMemoryInFlight.has(input.executionToken)) {
    return {
      status: 'already_executed',
      outcomes: input.items.map((item) => ({
        itemId: item.itemId,
        status: 'skipped',
        detailedStatus: 'skipped_duplicate',
        summary: `Skipped duplicate while in flight: ${item.title}`,
      })),
      summary: 'This confirmation is already running.',
    };
  }
  inMemoryInFlight.add(input.executionToken);

  try {
    const durableLedger = await readDurableLedger();
    const existing = durableLedger.entries[input.executionToken] ?? null;

    if (existing?.status === 'completed') {
      return {
        status: 'already_executed',
        priorStatus: 'completed',
        outcomes:
          existing.outcomes && existing.outcomes.length > 0
            ? existing.outcomes
            : input.items.map((item) => ({
                itemId: item.itemId,
                status: 'skipped',
                detailedStatus: 'skipped_duplicate',
                summary: `Already applied: ${item.title}`,
              })),
        summary: 'This confirmation was already applied.',
      };
    }

    if (
      existing &&
      (existing.status === 'partial_failure' || existing.status === 'failed') &&
      !input.isRetryOfPartialFailure
    ) {
      return {
        status: 'already_executed',
        priorStatus: existing.status,
        outcomes:
          existing.outcomes && existing.outcomes.length > 0
            ? existing.outcomes
            : input.items.map((item) => ({
                itemId: item.itemId,
                status: 'skipped',
                detailedStatus: 'skipped_duplicate',
                summary: `Already processed: ${item.title}`,
              })),
        summary: 'This confirmation was already processed. Use Retry failed items if needed.',
      };
    }

    if (input.isRetryOfPartialFailure && !existing) {
      return {
        status: 'stale',
        outcomes: input.items.map((item) => ({
          itemId: item.itemId,
          status: 'skipped',
          detailedStatus: 'skipped_stale',
          summary: `Recovery checkpoint expired: ${item.title}`,
        })),
        summary:
          'The recovery checkpoint for this retry has expired. Ask the assistant for a fresh preview before confirming.',
      };
    }

    const resumedFromInterrupted = existing?.status === 'in_flight';

    // Reconstruct already-completed item IDs from BOTH durable ledger and card state.
    const completedSet = new Set<string>(existing?.completedItemIds ?? []);
    for (const item of input.items) {
      if (item.status === 'succeeded' || item.status === 'skipped') {
        completedSet.add(item.itemId);
      }
    }

    if (!existing && input.items.length > 0 && completedSet.size === input.items.length) {
      return {
        status: 'already_executed',
        priorStatus: 'completed',
        outcomes: input.items.map((item) => ({
          itemId: item.itemId,
          status: 'skipped',
          detailedStatus: 'skipped_duplicate',
          summary: `Already applied: ${item.title}`,
        })),
        summary: 'This confirmation was already applied.',
      };
    }

    const createdRefs = new Map<string, string>(Object.entries(existing?.createdRefs ?? {}));
    const itemProgress: Record<string, ItemStepProgress> = existing
      ? (JSON.parse(JSON.stringify(existing.itemProgress)) as Record<string, ItemStepProgress>)
      : {};
    const undoPayloads: Record<string, UndoDescriptor> = {
      ...(existing?.undoPayloads ?? {}),
    };
    const remainingBaselineHashes: Record<string, string | null> = {
      ...(existing?.remainingBaselineHashes ?? {}),
    };

    // Revalidate target state hashes before mutating (reject stale confirmations).
    for (const item of input.items) {
      if (completedSet.has(item.itemId)) continue;
      const progress = itemProgress[item.itemId];
      const expectedBaselineHash = Object.prototype.hasOwnProperty.call(
        remainingBaselineHashes,
        item.itemId,
      )
        ? remainingBaselineHashes[item.itemId]
        : item.expectedStateHash;
      let isStale = false;
      if (progress?.kind === 'modify_workout_sets' && progress.updatedSetIds.length > 0) {
        if (expectedBaselineHash) {
          isStale = !(await revalidatePartialModifyWorkoutSets(
            item,
            progress,
            createdRefs,
            expectedBaselineHash,
          ));
        }
      } else if (progress?.kind === 'log_habit_progress' && progress.appliedDelta > 0) {
        const current = await readHabitAndCompletion(progress.habitId, progress.dateKey);
        const currentCount = current.completion?.count ?? 0;
        const currentCompUpdatedAt = current.completion?.updated_at ?? null;
        if (
          !current.habit ||
          current.habit.deleted_at ||
          (current.habit.status ?? 'active') !== 'active' ||
          (progress.lastCount !== undefined && currentCount !== progress.lastCount) ||
          (progress.lastCompletionUpdatedAt !== undefined &&
            currentCompUpdatedAt !== progress.lastCompletionUpdatedAt) ||
          (progress.lastHabitUpdatedAt !== undefined &&
            current.habit.updated_at !== progress.lastHabitUpdatedAt)
        ) {
          isStale = true;
        }
      } else if (progress?.kind === 'create_workout_routine' && progress.routineId) {
        isStale = !(await revalidatePartialWorkoutRoutineCreation(item, progress, createdRefs));
      } else if (progress?.kind === 'add_workout_exercises' && progress.exercises.length > 0) {
        isStale = !(await revalidatePartialAddWorkoutExercises(
          item,
          progress,
          createdRefs,
          expectedBaselineHash,
        ));
      } else if (progress?.kind === 'log_nutrition_entry' && progress.entryId) {
        const current = await readCalorieEntryRow(progress.entryId);
        if (
          !current ||
          current.deleted_at ||
          (progress.committedFoodName !== undefined &&
            current.food_name !== progress.committedFoodName) ||
          (progress.committedCalories !== undefined &&
            current.calories !== progress.committedCalories) ||
          (progress.committedProtein !== undefined &&
            current.protein !== progress.committedProtein) ||
          (progress.committedCarbs !== undefined && current.carbs !== progress.committedCarbs) ||
          (progress.committedFats !== undefined && current.fats !== progress.committedFats) ||
          (progress.committedFiber !== undefined && current.fiber !== progress.committedFiber) ||
          (progress.committedMealType !== undefined &&
            current.meal_type !== progress.committedMealType) ||
          (progress.committedConsumedOn !== undefined &&
            current.consumed_on !== progress.committedConsumedOn)
        ) {
          isStale = true;
        }
      } else if (progress?.kind === 'create_todo' && progress.todoId) {
        const current = await readTodoRow(progress.todoId);
        if (
          !current ||
          current.deleted_at ||
          (progress.committedTitle !== undefined && current.title !== progress.committedTitle) ||
          (progress.committedNotes !== undefined &&
            (current.notes ?? '') !== progress.committedNotes) ||
          (progress.committedDueDate !== undefined &&
            (current.due_date ?? null) !== progress.committedDueDate) ||
          (progress.committedPriority !== undefined &&
            current.priority !== progress.committedPriority) ||
          (progress.committedCompleted !== undefined &&
            current.completed !== progress.committedCompleted)
        ) {
          isStale = true;
        }
      } else if (progress?.kind === 'complete_todo' && progress.todoId) {
        const current = await readTodoRow(progress.todoId);
        if (
          !current ||
          current.deleted_at ||
          current.completed !== 1 ||
          current.title !== progress.beforeTodo.title ||
          (current.notes ?? null) !== (progress.beforeTodo.notes ?? null) ||
          (current.due_date ?? null) !== (progress.beforeTodo.dueDate ?? null) ||
          current.priority !== progress.beforeTodo.priority ||
          (current.recurrence ?? null) !== (progress.beforeTodo.recurrence ?? null) ||
          (expectedBaselineHash !== undefined &&
            expectedBaselineHash !== null &&
            computeTodoSnapshotHash(progress.beforeTodo) !== expectedBaselineHash)
        ) {
          isStale = true;
        }
      } else if (progress?.kind === 'update_todo' && progress.todoId) {
        const current = await readTodoRow(progress.todoId);
        if (
          !current ||
          current.deleted_at ||
          current.title !== progress.expectedTitle ||
          (current.notes ?? '') !== progress.expectedNotes ||
          (current.due_date ?? null) !== progress.expectedDueDate ||
          current.priority !== progress.expectedPriority ||
          current.completed !== progress.beforeTodo.completed ||
          (current.recurrence ?? null) !== (progress.beforeTodo.recurrence ?? null) ||
          (expectedBaselineHash !== undefined &&
            expectedBaselineHash !== null &&
            computeTodoSnapshotHash(progress.beforeTodo) !== expectedBaselineHash)
        ) {
          isStale = true;
        }
      } else if (
        !hasCommittedSubWrite(progress) &&
        (item.expectedStateHash ||
          Object.prototype.hasOwnProperty.call(remainingBaselineHashes, item.itemId))
      ) {
        // Only skip stale revalidation when the item has already committed at least
        // one durable sub-write (routine created, exercises added, or delta > 0).
        // When an earlier item in this same batch already created or mutated the target,
        // compare against the checkpointed post-write baseline (with createdRefs resolved)
        // so retries succeed while external edits made after partial failure are rejected.
        const currentHash = await computeTargetStateHash(item, createdRefs);
        isStale = currentHash !== expectedBaselineHash;
      }
      if (isStale) {
        return {
          status: 'stale',
          outcomes: input.items.map((it) => ({
            itemId: it.itemId,
            status: 'skipped',
            detailedStatus: completedSet.has(it.itemId) ? 'resumed_already_done' : 'skipped_stale',
            summary:
              it.itemId === item.itemId
                ? `Stale target state: ${it.title}`
                : `Skipped due to stale target: ${it.title}`,
          })),
          summary: `"${item.title}" changed since this preview was created. Ask the assistant to refresh the preview before confirming.`,
        };
      }
    }

    // Persist `in_flight` durably before starting mutations.
    const ledgerEntry: DurableExecutionLedgerEntry = {
      token: input.executionToken,
      status: 'in_flight',
      completedItemIds: Array.from(completedSet),
      createdRefs: Object.fromEntries(createdRefs.entries()),
      itemProgress,
      undoPayloads,
      remainingBaselineHashes,
      updatedAt: nextLedgerTimestampIso(),
    };

    const checkpoint = async (): Promise<void> => {
      ledgerEntry.completedItemIds = Array.from(completedSet);
      ledgerEntry.createdRefs = Object.fromEntries(createdRefs.entries());
      await persistLedgerEntry(ledgerEntry);
    };

    await checkpoint();

    const outcomes: ExecutedItemOutcome[] = [];
    const ctx = input.context ?? {};
    let executedPriorItemInRun = false;

    for (const item of input.items) {
      if (completedSet.has(item.itemId)) {
        outcomes.push({
          itemId: item.itemId,
          status: 'skipped',
          detailedStatus: 'resumed_already_done',
          summary: `Already applied: ${item.title}`,
          undo: ledgerEntry.undoPayloads[item.itemId],
        });
        continue;
      }

      // If an earlier item in this batch ran asynchronously, re-verify unrelated remaining
      // targets against their preserved baseline right before mutating so external edits
      // made during the earlier step are never overwritten.
      if (executedPriorItemInRun && !hasCommittedSubWrite(ledgerEntry.itemProgress[item.itemId])) {
        const expectedBeforeItem = Object.prototype.hasOwnProperty.call(
          remainingBaselineHashes,
          item.itemId,
        )
          ? remainingBaselineHashes[item.itemId]
          : item.expectedStateHash;
        if (expectedBeforeItem !== undefined && expectedBeforeItem !== null) {
          const liveHash = await computeTargetStateHash(item, createdRefs);
          if (liveHash !== expectedBeforeItem) {
            outcomes.push({
              itemId: item.itemId,
              status: 'skipped',
              detailedStatus: 'skipped_stale',
              summary: `Record changed before this step ran: ${item.title}`,
            });
            continue;
          }
        }
      }

      const outcome = await executeSingleItem(item, ctx, createdRefs, ledgerEntry, checkpoint);
      executedPriorItemInRun = true;
      outcomes.push(outcome);
      if (outcome.status === 'succeeded') {
        completedSet.add(item.itemId);
        delete ledgerEntry.itemProgress[item.itemId];
        delete remainingBaselineHashes[item.itemId];
        if (outcome.undo) {
          ledgerEntry.undoPayloads[item.itemId] = outcome.undo;
        }
        // Checkpoint completedItemIds BEFORE recomputing fallible remainingBaselineHashes so
        // a transient read failure on a subsequent item never loses this committed item.
        await checkpoint();
        const touchedTargets = await collectTouchedTargetKeysForCompletedItem(
          item,
          outcome,
          createdRefs,
        );
        let baselineUpdated = false;
        if (touchedTargets.size > 0) {
          for (const remainingItem of input.items) {
            if (
              completedSet.has(remainingItem.itemId) ||
              hasCommittedSubWrite(ledgerEntry.itemProgress[remainingItem.itemId])
            ) {
              continue;
            }
            const remainingDeps = getRemainingItemDependencyKeys(remainingItem, createdRefs);
            if (!hasAnyKeyOverlap(touchedTargets, remainingDeps)) {
              continue;
            }
            try {
              const nextHash = await computeTargetStateHash(remainingItem, createdRefs);
              if (remainingItem.expectedStateHash || !nextHash.endsWith(':stateless')) {
                remainingBaselineHashes[remainingItem.itemId] = nextHash;
                baselineUpdated = true;
              }
            } catch {
              // Preserve prior baseline hash if snapshot read transiently fails.
            }
          }
        }
        if (baselineUpdated) {
          await checkpoint();
        }
      }
    }

    const failed = outcomes.filter((o) => o.status === 'failed');
    const staleSkipped = outcomes.filter((o) => o.detailedStatus === 'skipped_stale');
    const newlySucceeded = outcomes.filter((o) => o.status === 'succeeded');
    const resumedDone = outcomes.filter((o) => o.detailedStatus === 'resumed_already_done');
    const totalCompleted = newlySucceeded.length + resumedDone.length;
    ledgerEntry.outcomes = outcomes;

    if (staleSkipped.length > 0 && failed.length === 0) {
      ledgerEntry.status = totalCompleted > 0 ? 'partial_failure' : 'failed';
      await checkpoint();
      return {
        status: 'stale',
        outcomes,
        summary:
          'A target record was edited while an earlier action ran. Ask the assistant for a fresh preview before confirming remaining changes.',
      };
    }

    if (failed.length === 0) {
      ledgerEntry.status = 'completed';
      await checkpoint();
      const summary = newlySucceeded.map((o) => o.summary).join(' ');
      return {
        status: 'completed',
        outcomes,
        summary:
          summary || (resumedDone.length > 0 ? 'All actions were already applied.' : 'Completed.'),
        ...(resumedFromInterrupted ? { resumedFromInterrupted: true } : {}),
      };
    }

    if (totalCompleted === 0) {
      ledgerEntry.status = 'failed';
      await checkpoint();
      return {
        status: 'failed',
        outcomes,
        summary: `0 of ${input.items.length} actions succeeded; ${failed.length} failed. You can retry the failed items safely.`,
        ...(resumedFromInterrupted ? { resumedFromInterrupted: true } : {}),
      };
    }

    ledgerEntry.status = 'partial_failure';
    await checkpoint();
    return {
      status: 'partial_failure',
      outcomes,
      summary: `${totalCompleted} of ${input.items.length} actions succeeded; ${failed.length} failed. You can retry only the failed items safely.`,
      ...(resumedFromInterrupted ? { resumedFromInterrupted: true } : {}),
    };
  } finally {
    inMemoryInFlight.delete(input.executionToken);
  }
}

export async function executeAssistantUndo(undo: UndoDescriptor): Promise<AssistantUndoResult> {
  const lockKey = getUndoLockKey(undo);
  if (inMemoryUndoInFlight.has(lockKey)) {
    return {
      ok: false,
      status: 'skipped_modified',
      message: 'Undo is already in progress.',
    };
  }
  inMemoryUndoInFlight.add(lockKey);

  try {
    switch (undo.kind) {
      case 'delete_todo': {
        const current = await readTodoRow(undo.todoId);
        if (!current || current.deleted_at) {
          return { ok: false, status: 'not_found', message: 'Task was already deleted.' };
        }
        const modified =
          (undo.expectedUpdatedAt !== undefined && current.updated_at !== undo.expectedUpdatedAt) ||
          (undo.expectedTitle !== undefined && current.title !== undo.expectedTitle) ||
          (undo.expectedNotes !== undefined &&
            (current.notes ?? '') !== (undo.expectedNotes ?? '')) ||
          (undo.expectedDueDate !== undefined &&
            (current.due_date ?? null) !== undo.expectedDueDate) ||
          (undo.expectedPriority !== undefined && current.priority !== undo.expectedPriority) ||
          (undo.expectedCompleted !== undefined && current.completed !== undo.expectedCompleted);
        if (modified) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: this task was edited after the assistant created it.',
          };
        }
        await removeTodo(undo.todoId);
        emitSectionRefresh(['todos']);
        return { ok: true, status: 'undone', message: 'Undid task creation.' };
      }
      case 'uncomplete_todo': {
        const current = await readTodoRow(undo.todoId);
        if (!current || current.deleted_at) {
          return { ok: false, status: 'not_found', message: 'Task no longer exists.' };
        }
        if (current.completed !== 1) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: this task is already incomplete.',
          };
        }
        const modified =
          (undo.expectedUpdatedAt !== undefined && current.updated_at !== undo.expectedUpdatedAt) ||
          (undo.expectedTitle !== undefined && current.title !== undo.expectedTitle) ||
          (undo.expectedNotes !== undefined &&
            (current.notes ?? '') !== (undo.expectedNotes ?? '')) ||
          (undo.expectedDueDate !== undefined &&
            (current.due_date ?? null) !== undo.expectedDueDate) ||
          (undo.expectedPriority !== undefined && current.priority !== undo.expectedPriority);
        if (modified) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: this task was edited after the assistant completed it.',
          };
        }
        await setTodoCompletionState(undo.todoId, 0);
        emitSectionRefresh(['todos']);
        return { ok: true, status: 'undone', message: 'Marked task incomplete again.' };
      }
      case 'reverse_habit_increment': {
        const { habit, completion } = await readHabitAndCompletion(undo.habitId, undo.dateKey);
        if (!habit || habit.deleted_at) {
          return { ok: false, status: 'not_found', message: 'Habit no longer exists.' };
        }
        const currentCount = completion?.count ?? 0;
        const modified =
          (undo.expectedCount !== undefined && currentCount !== undo.expectedCount) ||
          (undo.expectedCompletionUpdatedAt !== undefined &&
            (completion?.updated_at ?? null) !== undo.expectedCompletionUpdatedAt) ||
          (undo.expectedHabitUpdatedAt !== undefined &&
            habit.updated_at !== undo.expectedHabitUpdatedAt);
        if (modified) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: habit progress changed after the assistant logged it.',
          };
        }
        await decrementHabit(undo.habitId, undo.dateKey, undo.delta);
        emitSectionRefresh(['habits']);
        return { ok: true, status: 'undone', message: 'Reverted habit progress.' };
      }
      case 'delete_calorie_entry': {
        const current = await readCalorieEntryRow(undo.entryId);
        if (!current || current.deleted_at) {
          return {
            ok: false,
            status: 'not_found',
            message: 'Nutrition entry was already removed.',
          };
        }
        const modified =
          (undo.expectedUpdatedAt !== undefined && current.updated_at !== undo.expectedUpdatedAt) ||
          (undo.expectedFoodName !== undefined && current.food_name !== undo.expectedFoodName) ||
          (undo.expectedCalories !== undefined && current.calories !== undo.expectedCalories) ||
          (undo.expectedProtein !== undefined && current.protein !== undo.expectedProtein) ||
          (undo.expectedCarbs !== undefined && current.carbs !== undo.expectedCarbs) ||
          (undo.expectedFats !== undefined && current.fats !== undo.expectedFats) ||
          (undo.expectedFiber !== undefined && current.fiber !== undo.expectedFiber) ||
          (undo.expectedMealType !== undefined && current.meal_type !== undo.expectedMealType) ||
          (undo.expectedConsumedOn !== undefined &&
            current.consumed_on !== undo.expectedConsumedOn);
        if (modified) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: this nutrition entry was edited after the assistant logged it.',
          };
        }
        await deleteCalorieEntry(undo.entryId);
        emitSectionRefresh(['calories']);
        return { ok: true, status: 'undone', message: 'Removed logged nutrition entry.' };
      }
      case 'restore_workout_sets': {
        const snap = await readRoutineExerciseSnapshot(undo.exerciseId);
        if (!snap || snap.exercise.deleted_at) {
          return { ok: false, status: 'not_found', message: 'Exercise no longer exists.' };
        }
        if (
          undo.expectedExerciseUpdatedAt !== undefined &&
          snap.exercise.updated_at !== undo.expectedExerciseUpdatedAt
        ) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: this exercise was edited after the assistant updated its sets.',
          };
        }
        if (snap.sets.length !== undo.afterSets.length) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: exercise sets were modified after the assistant updated them.',
          };
        }
        const currentById = new Map(snap.sets.map((s) => [s.id, s]));
        const modified = undo.afterSets.some((expected) => {
          const current = currentById.get(expected.id);
          if (!current) return true;
          return !setMatchesSnapshot(current, expected);
        });
        if (modified) {
          return {
            ok: false,
            status: 'skipped_modified',
            message: 'Skipped undo: exercise sets were edited after the assistant updated them.',
          };
        }
        for (const before of undo.beforeSets) {
          if (!currentById.has(before.id)) {
            return {
              ok: false,
              status: 'skipped_modified',
              message:
                'Skipped undo: exercise sets were modified after the assistant updated them.',
            };
          }
        }
        await updateSetsAtomically(
          undo.beforeSets.map((before) => ({
            id: before.id,
            updates: {
              activeSeconds: before.activeSeconds,
              restSeconds: before.restSeconds,
              targetRepsMin: before.targetRepsMin,
              targetRepsMax: before.targetRepsMax,
              targetLoad: before.targetLoad,
              targetDurationSeconds: before.targetDurationSeconds,
              targetDistance: before.targetDistance,
              targetPace: before.targetPace,
            },
          })),
        );
        emitSectionRefresh(['workout']);
        return { ok: true, status: 'undone', message: 'Reverted exercise set prescriptions.' };
      }
      default:
        return { ok: false, status: 'failed', message: 'Undo is not available for this action.' };
    }
  } catch (err) {
    return {
      ok: false,
      status: 'failed',
      message: err instanceof Error ? err.message : 'Unable to undo this action.',
    };
  } finally {
    inMemoryUndoInFlight.delete(lockKey);
  }
}
