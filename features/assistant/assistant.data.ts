import { appMetaKeys, getAppMetaJsonOrDefault, setAppMetaJson } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';
import type {
  CalorieEntry,
  Habit,
  HabitCompletion,
  RoutineExercise,
  RoutineExerciseSet,
  Todo,
  WorkoutLog,
  WorkoutRoutine,
  WorkoutSessionExercise,
  WorkoutSessionSet,
} from '@/core/db/types';

/**
 * Local SQLite data-layer helpers for the M4 BYOM AI Assistant batch executor
 * and target-state snapshot hashing.
 *
 * Isolates all `getDatabase()` and `app_meta` ledger access inside `*.data.ts`
 * so `batchExecutor.ts` respects the repo's ESLint import boundaries.
 */

export type WorkoutLogSnapshot = {
  log: WorkoutLog;
  exercises: WorkoutSessionExercise[];
  sets: WorkoutSessionSet[];
};

export type WorkoutRoutineSnapshot = {
  routine: WorkoutRoutine;
  exercises: RoutineExercise[];
  sets: RoutineExerciseSet[];
};

export type RoutineExerciseSnapshot = {
  exercise: RoutineExercise;
  sets: RoutineExerciseSet[];
};

export type LinkedActionRuleSnapshotRow = {
  id: string;
  status: string;
  trigger_type: string;
  target_feature: string;
  target_entity_type: string;
  target_entity_id: string | null;
  effect_type: string;
  effect_payload: string;
  deleted_at: string | null;
  updated_at: string;
};

export type LinkedActionEntitySnapshot =
  | {
      tracked: true;
      entityType: 'todo' | 'habit' | 'workout_routine';
      entityId: string;
      exists: boolean;
      deletedAt: string | null;
      updatedAt: string | null;
      status?: string | null;
    }
  | {
      tracked: false;
      entityType: string;
      entityId: string;
    };

export async function readAssistantExecutionLedgerStore<T>(
  fallback: T,
  normalize: (raw: unknown) => T | null,
): Promise<T> {
  const db = await getDatabase();
  return getAppMetaJsonOrDefault<T>(db, appMetaKeys.assistantExecutionLedger, fallback, normalize);
}

export async function writeAssistantExecutionLedgerStore<T>(store: T): Promise<void> {
  const db = await getDatabase();
  await setAppMetaJson(db, appMetaKeys.assistantExecutionLedger, store);
}

export async function readTodoRow(todoId: string): Promise<Todo | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<Todo>('SELECT * FROM todos WHERE id = ?', [todoId]);
  return row ?? null;
}

export async function readCalorieEntryRow(entryId: string): Promise<CalorieEntry | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<CalorieEntry>('SELECT * FROM calorie_entries WHERE id = ?', [
    entryId,
  ]);
  return row ?? null;
}

export async function readHabitAndCompletion(
  habitId: string,
  dateKey: string,
): Promise<{ habit: Habit | null; completion: HabitCompletion | null }> {
  const db = await getDatabase();
  const habit =
    (await db.getFirstAsync<Habit>('SELECT * FROM habits WHERE id = ?', [habitId])) ?? null;
  const completion =
    (await db.getFirstAsync<HabitCompletion>(
      'SELECT * FROM habit_completions WHERE habit_id = ? AND date_key = ?',
      [habitId, dateKey],
    )) ?? null;
  return { habit, completion };
}

export async function readWorkoutLogSnapshot(
  workoutLogId: string,
): Promise<WorkoutLogSnapshot | null> {
  const db = await getDatabase();
  const log = await db.getFirstAsync<WorkoutLog>('SELECT * FROM workout_logs WHERE id = ?', [
    workoutLogId,
  ]);
  if (!log) return null;
  const exercises = await db.getAllAsync<WorkoutSessionExercise>(
    'SELECT * FROM workout_session_exercises WHERE log_id = ? ORDER BY id ASC',
    [workoutLogId],
  );
  const sets =
    exercises.length > 0
      ? await db.getAllAsync<WorkoutSessionSet>(
          `SELECT * FROM workout_session_sets
           WHERE session_exercise_id IN (${exercises.map(() => '?').join(', ')})
           ORDER BY session_exercise_id ASC, set_number ASC, id ASC`,
          exercises.map((e) => e.id),
        )
      : [];
  return { log, exercises, sets };
}

export async function readWorkoutRoutineSnapshot(
  routineId: string,
): Promise<WorkoutRoutineSnapshot | null> {
  const db = await getDatabase();
  const routine = await db.getFirstAsync<WorkoutRoutine>(
    'SELECT * FROM workout_routines WHERE id = ?',
    [routineId],
  );
  if (!routine) return null;
  const exercises = await db.getAllAsync<RoutineExercise>(
    `SELECT * FROM routine_exercises
     WHERE routine_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, id ASC`,
    [routineId],
  );
  const sets =
    exercises.length > 0
      ? await db.getAllAsync<RoutineExerciseSet>(
          `SELECT * FROM routine_exercise_sets
           WHERE exercise_id IN (${exercises.map(() => '?').join(', ')})
             AND deleted_at IS NULL
           ORDER BY exercise_id ASC, set_number ASC, id ASC`,
          exercises.map((e) => e.id),
        )
      : [];
  return { routine, exercises, sets };
}

export async function readRoutineExerciseSnapshot(
  exerciseId: string,
): Promise<RoutineExerciseSnapshot | null> {
  const db = await getDatabase();
  const exercise = await db.getFirstAsync<RoutineExercise>(
    'SELECT * FROM routine_exercises WHERE id = ?',
    [exerciseId],
  );
  if (!exercise) return null;
  const sets = await db.getAllAsync<RoutineExerciseSet>(
    `SELECT * FROM routine_exercise_sets
     WHERE exercise_id = ? AND deleted_at IS NULL
     ORDER BY set_number ASC, id ASC`,
    [exerciseId],
  );
  return { exercise, sets };
}

export async function readRoutineExerciseSetRow(setId: string): Promise<RoutineExerciseSet | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<RoutineExerciseSet>(
    'SELECT * FROM routine_exercise_sets WHERE id = ?',
    [setId],
  );
  return row ?? null;
}

export async function readLinkedActionRulesSnapshot(input: {
  sourceFeature: string;
  sourceEntityType: string;
  sourceEntityId: string;
}): Promise<LinkedActionRuleSnapshotRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<LinkedActionRuleSnapshotRow>(
    `SELECT id, status, trigger_type, target_feature, target_entity_type,
            target_entity_id, effect_type, effect_payload, deleted_at, updated_at
     FROM linked_action_rules
     WHERE source_feature = ? AND source_entity_type = ? AND source_entity_id = ?
       AND deleted_at IS NULL
     ORDER BY id ASC`,
    [input.sourceFeature, input.sourceEntityType, input.sourceEntityId],
  );
}

export async function readLinkedActionEntitySnapshot(
  entityType: string,
  entityId: string,
): Promise<LinkedActionEntitySnapshot> {
  const db = await getDatabase();
  switch (entityType) {
    case 'todo': {
      const row = await db.getFirstAsync<{ deleted_at: string | null; updated_at: string }>(
        'SELECT deleted_at, updated_at FROM todos WHERE id = ?',
        [entityId],
      );
      return {
        tracked: true,
        entityType: 'todo',
        entityId,
        exists: Boolean(row),
        deletedAt: row?.deleted_at ?? null,
        updatedAt: row?.updated_at ?? null,
      };
    }
    case 'habit': {
      const row = await db.getFirstAsync<{
        deleted_at: string | null;
        updated_at: string;
        status: string | null;
      }>('SELECT deleted_at, updated_at, status FROM habits WHERE id = ?', [entityId]);
      return {
        tracked: true,
        entityType: 'habit',
        entityId,
        exists: Boolean(row),
        deletedAt: row?.deleted_at ?? null,
        updatedAt: row?.updated_at ?? null,
        status: row ? (row.status ?? 'active') : null,
      };
    }
    case 'workout_routine': {
      const row = await db.getFirstAsync<{ deleted_at: string | null; updated_at: string }>(
        'SELECT deleted_at, updated_at FROM workout_routines WHERE id = ?',
        [entityId],
      );
      return {
        tracked: true,
        entityType: 'workout_routine',
        entityId,
        exists: Boolean(row),
        deletedAt: row?.deleted_at ?? null,
        updatedAt: row?.updated_at ?? null,
      };
    }
    default:
      return {
        tracked: false,
        entityType,
        entityId,
      };
  }
}
