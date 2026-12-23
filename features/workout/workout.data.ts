import { getDatabase } from '@/core/db/client';
import { notifyActiveSessionChanged } from '@/core/events/activeSessionBus';
import type { StarterTemplatePack } from './starterTemplates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  appMetaKeys,
  deleteAppMetaKey,
  getAppMetaText,
  getAppMetaJsonOrDefault,
  readAppMetaJson,
  setAppMetaJson,
} from '@/core/db/appMeta';
import { withSQLiteTransaction } from '@/core/db/transactions';
import {
  BodyWeightEntry,
  CustomExercise,
  RoutineExercise,
  RoutineExerciseSet,
  WorkoutLog,
  WorkoutModality,
  WorkoutPlanKind,
  WorkoutProgressionMode,
  WorkoutRoutine,
  WorkoutScheduleOverride,
  WorkoutSessionExercise,
  WorkoutSessionSet,
  WorkoutWeeklyPlanEntry,
} from '@/core/db/types';
import type { LinkedActionEffectAdapterResult } from '@/core/linked-actions/linkedActions.types';
import {
  deleteLinkedActionRulesForTargetEntity,
  markLinkedActionExecutionAppliedInTransaction,
  replaceLinkedActionRulesForSourceEntity,
  persistLinkedActionEventIfRuleMatchesInTransaction,
  settlePendingLinkedActionEventsForSourceInTransaction,
} from '@/core/linked-actions/linkedActions.data';
import { linkedActionsEngine } from '@/core/linked-actions/linkedActions.engine';

import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { createId } from '@/lib/id';
import {
  getUtcIsoRangeForLocalDateKeys,
  isValidDateKey,
  nowIso,
  timestampToLocalDateKey,
  toDateKey,
} from '@/lib/time';
import {
  runBackupMutation,
  runRecoverableSettingsMutation,
  runSyncedMutation,
} from '@/core/sync/syncedMutation';
import type { WorkoutEffortScale, WorkoutWeightUnit } from '@/core/db/types';
import type { SyncRecord } from '@/core/sync/sync.engine';
import { requestWorkoutReminderReconciliation } from '@/core/notifications/workoutReminderSignals';
import {
  assertExerciseProgressionWrite,
  assertExerciseSortOrderWrite,
  assertExerciseWrite,
  assertRoutineWrite,
  assertSetPrescriptionWrite,
  validateSetTiming,
} from '@/lib/validation';
import {
  clampRestSeconds,
  DEFAULT_REST_SECONDS,
  LEGACY_REST_SECONDS_STORAGE_KEY,
  normalizeStoredRestSeconds,
  readLegacyStoredRestSeconds,
} from './restTimerPreferences';

/** Nested configuration changes bump the synced parent so remotes refetch the full routine. */
async function touchWorkoutRoutine(
  db: Awaited<ReturnType<typeof getDatabase>>,
  routineId: string,
  now: string,
): Promise<boolean> {
  const result = await db.runAsync(
    `UPDATE workout_routines SET updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    [now, routineId],
  );
  return result.changes === 1;
}

/** Wall-clock session duration in whole seconds; null unless both timestamps
 * parse — unknown stays null, never a fabricated zero-length session. */
function deriveDurationSeconds(
  startedAtIso: string | null,
  endedAtIso: string | null,
): number | null {
  if (!startedAtIso || !endedAtIso) return null;
  const startMs = Date.parse(startedAtIso);
  const endMs = Date.parse(endedAtIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  return Math.max(0, Math.round((endMs - startMs) / 1000));
}

async function insertWorkoutLogRecord(input: {
  db: Awaited<ReturnType<typeof getDatabase>>;
  logId: string;
  routineId: string;
  notes: string | null;
  completedAtIso: string;
  createdAtIso: string;
  startedAtIso: string | null;
  endedAtIso: string | null;
  durationSeconds: number | null;
  requireActiveRoutine: boolean;
  routineNameSnapshot?: string;
  enqueue: (record: SyncRecord) => void;
}): Promise<{
  status: 'applied' | 'skipped';
  reason: string | null;
  routineName: string | null;
}> {
  const routine = await input.db.getFirstAsync<Pick<WorkoutRoutine, 'id' | 'name' | 'deleted_at'>>(
    `SELECT id, name, deleted_at
     FROM workout_routines
     WHERE id = ?`,
    [input.routineId],
  );

  if (input.requireActiveRoutine && (!routine || routine.deleted_at !== null)) {
    return {
      status: 'skipped',
      reason: 'target_missing',
      routineName: null,
    };
  }

  const existing = await input.db.getFirstAsync<Pick<WorkoutLog, 'id'>>(
    `SELECT id
     FROM workout_logs
     WHERE id = ?`,
    [input.logId],
  );

  if (!existing) {
    await input.db.runAsync(
      `INSERT INTO workout_logs (id, routine_id, notes, completed_at, created_at,
         started_at, ended_at, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.logId,
        input.routineId,
        input.notes,
        input.completedAtIso,
        input.createdAtIso,
        input.startedAtIso,
        input.endedAtIso,
        input.durationSeconds,
      ],
    );
    // New logs keep a routine-name snapshot so history remains intelligible
    // after a routine rename/delete. The separate update preserves the
    // legacy insert contract used by existing callers/tests.
    await input.db.runAsync('UPDATE workout_logs SET routine_name = ? WHERE id = ?', [
      input.routineNameSnapshot ?? routine?.name ?? null,
      input.logId,
    ]);
    input.enqueue({
      entity: 'workout_logs',
      id: input.logId,
      updatedAt: input.completedAtIso,
      operation: 'create',
    });
    // Workout history is meaningful user content: it durably claims the
    // dataset for the current anonymous owner (handled by the mutation
    // wrapper's owner-claiming transaction).
  }

  return {
    status: 'applied',
    reason: null,
    routineName: input.routineNameSnapshot ?? routine?.name ?? null,
  };
}

export async function listRoutines(): Promise<WorkoutRoutine[]> {
  const db = await getDatabase();
  return db.getAllAsync<WorkoutRoutine>(
    'SELECT * FROM workout_routines WHERE deleted_at IS NULL ORDER BY created_at DESC',
  );
}

export async function addRoutine(
  name: string,
  description: string,
  goalTag?: string | null,
): Promise<string> {
  // Data-layer hard reject (same contract as the UI validateRoutineName
  // path): non-UI writers must never land an empty/overlong row.
  assertRoutineWrite({ name });
  const id = createId('wrk');
  const now = nowIso();
  const db = await getDatabase();
  await runSyncedMutation({
    db,
    record: { entity: 'workout_routines', id, updatedAt: now, operation: 'create' },
    mutate: async (transactionDb, enqueue) => {
      if (goalTag === undefined) {
        await transactionDb.runAsync(
          'INSERT INTO workout_routines (id, name, description, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, NULL)',
          [id, name, description || null, now, now],
        );
      } else {
        await transactionDb.runAsync(
          'INSERT INTO workout_routines (id, name, description, goal_tag, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
          [id, name, description || null, goalTag?.trim() || null, now, now],
        );
      }
      return { changed: true, value: undefined };
    },
  });
  return id;
}

/** Creates routines with their exercises in one transaction: all of them, or none. */
export async function addRoutinesWithExercises(
  routines: readonly {
    name: string;
    description: string;
    goalTag: string;
    exercises: readonly {
      name: string;
      modality: WorkoutModality;
      supportsExternalLoad: boolean;
    }[];
  }[],
): Promise<string[]> {
  for (const routine of routines) {
    assertRoutineWrite({ name: routine.name });
    for (const exercise of routine.exercises) {
      assertExerciseWrite({ name: exercise.name });
      assertWorkoutModality(exercise.modality);
    }
  }
  const db = await getDatabase();
  const startedAtMs = Date.parse(nowIso());
  const outcome = await runBackupMutation<string[]>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const ids: string[] = [];
      for (const [index, routine] of routines.entries()) {
        const routineId = createId('wrk');
        // `listRoutines` sorts by creation time, so each routine needs its own.
        const now = new Date(startedAtMs + index).toISOString();
        await transactionDb.runAsync(
          'INSERT INTO workout_routines (id, name, description, goal_tag, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
          [routineId, routine.name, routine.description || null, routine.goalTag, now, now],
        );
        enqueue({
          entity: 'workout_routines',
          id: routineId,
          updatedAt: now,
          operation: 'create',
        });
        for (const [sortOrder, exercise] of routine.exercises.entries()) {
          const exerciseId = createId('ex');
          await transactionDb.runAsync(
            `INSERT INTO routine_exercises
               (id, routine_id, name, sort_order, modality, unilateral, supports_external_load,
                progression_mode, created_at, updated_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, 0, ?, 'none', ?, ?, NULL)`,
            [
              exerciseId,
              routineId,
              exercise.name,
              sortOrder,
              exercise.modality,
              exercise.supportsExternalLoad ? 1 : 0,
              now,
              now,
            ],
          );
          enqueue({
            entity: 'routine_exercises',
            id: exerciseId,
            updatedAt: now,
            operation: 'create',
          });
        }
        ids.push(routineId);
      }
      return { changed: ids.length > 0, value: ids };
    },
  });
  return outcome.value;
}

export type RoutineUpdate = Partial<{
  name: string;
  description: string | null;
  goalTag: string | null;
}>;

export async function updateRoutine(routineId: string, updates: RoutineUpdate): Promise<void> {
  // An explicitly passed name must satisfy the write contract (reject,
  // never silently keep the old row like the pre-assert fallback did).
  if (updates.name !== undefined) assertRoutineWrite({ name: updates.name });
  const db = await getDatabase();
  const now = nowIso();
  await runSyncedMutation({
    db,
    record: { entity: 'workout_routines', id: routineId, updatedAt: now, operation: 'update' },
    mutate: async (transactionDb) => {
      // Read the current row inside the same serialized mutation transaction:
      // concurrent edits to different fields must not let a slower stale
      // snapshot overwrite a newer sibling field (the same rule updateExercise
      // and updateSet already enforce).
      const current = await transactionDb.getFirstAsync<WorkoutRoutine>(
        'SELECT * FROM workout_routines WHERE id = ? AND deleted_at IS NULL',
        [routineId],
      );
      if (!current) return { changed: false, value: undefined };
      const name = updates.name?.trim() || current.name;
      const description =
        updates.description === undefined
          ? current.description
          : updates.description?.trim() || null;
      const goalTag =
        updates.goalTag === undefined
          ? (current.goal_tag ?? null)
          : updates.goalTag?.trim() || null;
      const result = await transactionDb.runAsync(
        `UPDATE workout_routines
         SET name = ?, description = ?, goal_tag = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [name, description, goalTag, now, routineId],
      );
      return { changed: result.changes === 1, value: undefined };
    },
  });
}

export type CompleteRoutineResult = {
  status: 'applied' | 'skipped';
  reason: string | null;
  routineName: string | null;
  /** The workout_logs row id when applied; null when skipped (no row written). */
  logId: string | null;
};

export async function completeRoutine(
  routineId: string,
  notes?: string,
): Promise<CompleteRoutineResult> {
  const db = await getDatabase();
  const logId = createId('wrk');
  const now = nowIso();

  let persistedCompleteEventId: string | null = null;
  const outcome = await runBackupMutation<CompleteRoutineResult>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const record = await insertWorkoutLogRecord({
        db: transactionDb,
        logId,
        routineId,
        notes: notes ?? null,
        completedAtIso: now,
        createdAtIso: now,
        // Quick-complete records no timed session: unknown stays NULL.
        startedAtIso: null,
        endedAtIso: null,
        durationSeconds: null,
        requireActiveRoutine: true,
        enqueue,
      });
      const applied = record.status === 'applied';
      persistedCompleteEventId = applied
        ? await persistLinkedActionEventIfRuleMatchesInTransaction(transactionDb, {
            feature: 'workout',
            entityType: 'workout_routine',
            entityId: routineId,
            triggerType: 'workout.completed',
            sourceRecordId: logId,
            sourceDateKey: toDateKey(new Date(now)),
            occurredAt: now,
            label: record.routineName ?? 'Workout',
          })
        : null;
      return {
        changed: applied,
        value: {
          status: record.status,
          reason: record.reason,
          routineName: record.routineName,
          logId: applied ? logId : null,
        } satisfies CompleteRoutineResult,
      };
    },
  });
  if (outcome.value.status === 'applied' && outcome.value.logId) {
    emitSectionRefresh(['workout']);
    try {
      await linkedActionsEngine.processSourceAction({
        ...(persistedCompleteEventId ? { eventId: persistedCompleteEventId } : {}),
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routineId,
        triggerType: 'workout.completed',
        sourceRecordId: outcome.value.logId,
        sourceDateKey: toDateKey(new Date(now)),
        occurredAt: now,
        label: outcome.value.routineName ?? 'Workout',
      });
    } catch (error) {
      console.warn('[linked-actions] workout.completed dispatch failed after commit', error);
    }
  }
  return outcome.value;
}

export async function listWorkoutLogsForRange(
  startDateKey: string,
  endDateKey: string,
): Promise<WorkoutLog[]> {
  const db = await getDatabase();
  const { startUtcIso, endUtcExclusiveIso } = getUtcIsoRangeForLocalDateKeys(
    startDateKey,
    endDateKey,
  );
  return db.getAllAsync<WorkoutLog>(
    `SELECT * FROM workout_logs
     WHERE completed_at >= ?
       AND completed_at < ?
     ORDER BY completed_at DESC`,
    [startUtcIso, endUtcExclusiveIso],
  );
}

export type WorkoutSessionExerciseCount = {
  logId: string;
  exerciseCount: number;
};

/**
 * Per-log session-exercise counts for history provenance. A log absent from
 * the result has no recorded exercises — the quick-log contract
 * (`completeRoutine` writes the log row only). Read-only; no sync enqueue.
 */
export async function listWorkoutSessionExerciseCounts(): Promise<WorkoutSessionExerciseCount[]> {
  const db = await getDatabase();
  return db.getAllAsync<WorkoutSessionExerciseCount>(
    `SELECT log_id AS logId, COUNT(*) AS exerciseCount
     FROM workout_session_exercises
     GROUP BY log_id`,
  );
}

export async function deleteRoutine(routineId: string): Promise<void> {
  const now = nowIso();
  const db = await getDatabase();
  await runSyncedMutation({
    db,
    record: { entity: 'workout_routines', id: routineId, updatedAt: now, operation: 'delete' },
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        'UPDATE workout_routines SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        [now, now, routineId],
      );
      if (result.changes === 0) return { changed: false, value: undefined };

      // Configuration children are tombstoned with their parent. Historical
      // workout logs intentionally remain so past sessions keep their audit
      // trail after a routine is removed.
      const exerciseRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM routine_exercises WHERE routine_id = ? AND deleted_at IS NULL`,
        [routineId],
      );
      const setRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM routine_exercise_sets
         WHERE exercise_id IN (
           SELECT id FROM routine_exercises WHERE routine_id = ?
         ) AND deleted_at IS NULL`,
        [routineId],
      );
      await transactionDb.runAsync(
        `UPDATE routine_exercises
         SET deleted_at = ?, updated_at = ?
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [now, now, routineId],
      );
      await transactionDb.runAsync(
        `UPDATE routine_exercise_sets
         SET deleted_at = ?, updated_at = ?
         WHERE exercise_id IN (
           SELECT id FROM routine_exercises WHERE routine_id = ?
         ) AND deleted_at IS NULL`,
        [now, now, routineId],
      );
      for (const exercise of exerciseRows) {
        enqueue({
          entity: 'routine_exercises',
          id: exercise.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      for (const setRow of setRows) {
        enqueue({
          entity: 'routine_exercise_sets',
          id: setRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      // The weekly plan and the one-day overrides both name a routine. Leaving
      // an entry that points at this tombstoned routine makes the landing say
      // "Rest day" while Today still promises a scheduled workout (the weekly
      // cell is derived through the routine-name lookup, Today's hero is not),
      // and native reminders keep firing for a routine that no longer exists.
      // Tombstone the plan rows with their parent so the day returns to
      // unplanned — deleting a routine must not invent a rest day either.
      const planRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM workout_weekly_plan
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [routineId],
      );
      const overrideRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM workout_schedule_overrides
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [routineId],
      );
      await transactionDb.runAsync(
        `UPDATE workout_weekly_plan SET deleted_at = ?, updated_at = ?
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [now, now, routineId],
      );
      await transactionDb.runAsync(
        `UPDATE workout_schedule_overrides SET deleted_at = ?, updated_at = ?
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [now, now, routineId],
      );
      for (const planRow of planRows) {
        enqueue({
          entity: 'workout_weekly_plan',
          id: planRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      for (const overrideRow of overrideRows) {
        enqueue({
          entity: 'workout_schedule_overrides',
          id: overrideRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routineId,
        rules: [],
        db: transactionDb,
        enqueue,
      });
      await deleteLinkedActionRulesForTargetEntity({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: routineId,
        deletedAt: now,
        db: transactionDb,
        enqueue,
      });
      return { changed: true, value: undefined };
    },
  });
  requestWorkoutReminderReconciliation();
}

// --- Exercises ---

/**
 * Permanently removes an accidentally logged workout session. Follows the
 * `saved_meals` hard-delete exception: none of the three log tables carries a
 * `deleted_at` column, so the local rows are hard-deleted and every removed
 * row records a durable remote delete intent in the same transaction.
 * Routine templates and historical logs of other sessions are untouched.
 */
export async function deleteWorkoutLog(logId: string): Promise<boolean> {
  const db = await getDatabase();
  const now = nowIso();
  const { changed } = await runSyncedMutation({
    db,
    record: { entity: 'workout_logs', id: logId, updatedAt: now, operation: 'delete' },
    mutate: async (transactionDb, enqueue) => {
      const existing = await transactionDb.getFirstAsync<{ id: string }>(
        'SELECT id FROM workout_logs WHERE id = ?',
        [logId],
      );
      if (!existing) return { changed: false, value: false };
      const exerciseRows = await transactionDb.getAllAsync<{ id: string }>(
        'SELECT id FROM workout_session_exercises WHERE log_id = ?',
        [logId],
      );
      const setRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM workout_session_sets
         WHERE session_exercise_id IN (
           SELECT id FROM workout_session_exercises WHERE log_id = ?
         )`,
        [logId],
      );
      await transactionDb.runAsync(
        `DELETE FROM workout_session_sets
         WHERE session_exercise_id IN (
           SELECT id FROM workout_session_exercises WHERE log_id = ?
         )`,
        [logId],
      );
      await transactionDb.runAsync('DELETE FROM workout_session_exercises WHERE log_id = ?', [
        logId,
      ]);
      await transactionDb.runAsync('DELETE FROM workout_logs WHERE id = ?', [logId]);
      await settlePendingLinkedActionEventsForSourceInTransaction(transactionDb, {
        feature: 'workout',
        entityType: 'workout_routine',
        sourceRecordId: logId,
        reason: 'source_deleted',
        updatedAt: now,
      });
      for (const setRow of setRows) {
        enqueue({
          entity: 'workout_session_sets',
          id: setRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      for (const exerciseRow of exerciseRows) {
        enqueue({
          entity: 'workout_session_exercises',
          id: exerciseRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      return { changed: true, value: true };
    },
  });
  if (changed) {
    emitSectionRefresh(['workout']);
    try {
      await linkedActionsEngine.reconcileReversedSourceAction({
        feature: 'workout',
        entityType: 'workout_routine',
        sourceRecordId: logId,
      });
    } catch (error) {
      console.warn('[linked-actions] workout reversal failed after deleteWorkoutLog', error);
    }
  }
  return changed;
}

export async function addExercise(input: {
  routineId: string;
  name: string;
  sortOrder?: number;
  catalogExerciseId?: string | null;
  modality?: WorkoutModality;
  unilateral?: boolean;
  supportsExternalLoad?: boolean;
  notes?: string | null;
  supersetGroup?: string | null;
  progressionMode?: WorkoutProgressionMode;
  progressionIncrement?: number | null;
  progressionMinReps?: number | null;
  progressionMaxReps?: number | null;
}): Promise<string> {
  // Data-layer hard reject (same contract as the UI validateExerciseName
  // path): non-UI writers must never land an empty/overlong row.
  assertExerciseWrite({ name: input.name });
  // The exercise-level progression prescription and ordering fields share the
  // recovery contract enforced by `core/backup/backupValidators.ts`. Rejecting
  // them here keeps every stored row importable; without it a routine saved
  // with e.g. a negative increment could never be restored from backup.
  if (input.sortOrder !== undefined) assertExerciseSortOrderWrite(input.sortOrder);
  assertExerciseProgressionWrite(input);
  if (input.modality !== undefined) assertWorkoutModality(input.modality);
  const db = await getDatabase();
  const id = createId('ex');
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const routine = await transactionDb.getFirstAsync<{ id: string }>(
        'SELECT id FROM workout_routines WHERE id = ? AND deleted_at IS NULL',
        [input.routineId],
      );
      if (!routine) throw new Error('Routine not found.');
      await transactionDb.runAsync(
        `INSERT INTO routine_exercises
           (id, routine_id, name, sort_order, catalog_exercise_id, modality, unilateral,
            supports_external_load, notes,
            superset_group, progression_mode, progression_increment, progression_min_reps,
            progression_max_reps, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          input.routineId,
          input.name,
          input.sortOrder ?? 0,
          input.catalogExerciseId ?? null,
          input.modality ?? 'timed',
          input.unilateral ? 1 : 0,
          input.supportsExternalLoad === undefined
            ? input.catalogExerciseId
              ? input.modality === 'weighted_strength'
                ? 1
                : 0
              : 1
            : input.supportsExternalLoad
              ? 1
              : 0,
          input.notes ?? null,
          input.supersetGroup ?? null,
          input.progressionMode ?? 'none',
          input.progressionIncrement ?? null,
          input.progressionMinReps ?? null,
          input.progressionMaxReps ?? null,
          now,
          now,
        ],
      );
      if (!(await touchWorkoutRoutine(transactionDb, input.routineId, now))) {
        throw new Error('Routine was deleted while adding the exercise.');
      }
      enqueue({
        entity: 'workout_routines',
        id: input.routineId,
        updatedAt: now,
        operation: 'update',
      });
      enqueue({ entity: 'routine_exercises', id, updatedAt: now, operation: 'create' });
      return { changed: true, value: undefined };
    },
  });
  return id;
}

export async function listExercises(routineId: string): Promise<RoutineExercise[]> {
  const db = await getDatabase();
  return db.getAllAsync<RoutineExercise>(
    `SELECT * FROM routine_exercises
     WHERE routine_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, created_at ASC`,
    [routineId],
  );
}

export async function deleteExercise(id: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  const row = await db.getFirstAsync<{ routine_id: string }>(
    `SELECT routine_id FROM routine_exercises WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (!row) return;
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const setRows = await transactionDb.getAllAsync<{ id: string }>(
        `SELECT id FROM routine_exercise_sets WHERE exercise_id = ? AND deleted_at IS NULL`,
        [id],
      );
      const result = await transactionDb.runAsync(
        `UPDATE routine_exercises
       SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL
         AND routine_id IN (SELECT id FROM workout_routines WHERE deleted_at IS NULL)`,
        [now, now, id],
      );
      if (result.changes === 0) return { changed: false, value: undefined };
      await transactionDb.runAsync(
        `UPDATE routine_exercise_sets
       SET deleted_at = ?, updated_at = ? WHERE exercise_id = ? AND deleted_at IS NULL`,
        [now, now, id],
      );
      if (!(await touchWorkoutRoutine(transactionDb, row.routine_id, now))) {
        throw new Error('Routine was deleted while deleting the exercise.');
      }
      enqueue({
        entity: 'workout_routines',
        id: row.routine_id,
        updatedAt: now,
        operation: 'update',
      });
      enqueue({ entity: 'routine_exercises', id, updatedAt: now, operation: 'delete' });
      for (const setRow of setRows) {
        enqueue({
          entity: 'routine_exercise_sets',
          id: setRow.id,
          updatedAt: now,
          operation: 'delete',
        });
      }
      return { changed: true, value: undefined };
    },
  });
}

export async function updateExerciseOrder(orderedIds: string[]): Promise<void> {
  if (orderedIds.length === 0) return;
  const db = await getDatabase();
  const now = nowIso();
  const first = await db.getFirstAsync<{ routine_id: string }>(
    `SELECT e.routine_id
     FROM routine_exercises e
     INNER JOIN workout_routines r ON r.id = e.routine_id AND r.deleted_at IS NULL
     WHERE e.id = ? AND e.deleted_at IS NULL`,
    [orderedIds[0]],
  );
  if (!first) return;
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const placeholders = orderedIds.map(() => '?').join(', ');
      const rows = await transactionDb.getAllAsync<{ id: string; routine_id: string }>(
        `SELECT id, routine_id FROM routine_exercises
       WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
        orderedIds,
      );
      if (
        rows.length !== orderedIds.length ||
        rows.some((row) => row.routine_id !== first.routine_id)
      ) {
        return { changed: false, value: undefined };
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await transactionDb.runAsync(
          `UPDATE routine_exercises
         SET sort_order = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
          [i + 1, now, orderedIds[i]],
        );
      }
      if (!(await touchWorkoutRoutine(transactionDb, first.routine_id, now))) {
        throw new Error('Routine was deleted while reordering exercises.');
      }
      enqueue({
        entity: 'workout_routines',
        id: first.routine_id,
        updatedAt: now,
        operation: 'update',
      });
      for (const orderedId of orderedIds) {
        enqueue({
          entity: 'routine_exercises',
          id: orderedId,
          updatedAt: now,
          operation: 'update',
        });
      }
      return { changed: true, value: undefined };
    },
  });
}

// --- Sets ---

export async function addSet(input: {
  exerciseId: string;
  /** Omitted = assign the next number inside the write transaction (race-safe). */
  setNumber?: number;
  activeSeconds: number;
  restSeconds: number;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  targetLoad?: number | null;
  targetDurationSeconds?: number | null;
  targetDistance?: number | null;
  targetPace?: number | null;
}): Promise<string> {
  const timingErr = validateSetTiming(input.activeSeconds, input.restSeconds);
  if (timingErr) throw new Error(timingErr);
  assertSetPrescriptionWrite(input);
  const db = await getDatabase();
  const id = createId('eset');
  const now = nowIso();
  const exRow = await db.getFirstAsync<{ routine_id: string }>(
    `SELECT e.routine_id
     FROM routine_exercises e
     INNER JOIN workout_routines r ON r.id = e.routine_id AND r.deleted_at IS NULL
     WHERE e.id = ? AND e.deleted_at IS NULL`,
    [input.exerciseId],
  );
  if (!exRow) throw new Error('Exercise or routine not found.');
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const activeExercise = await transactionDb.getFirstAsync<{ routine_id: string }>(
        `SELECT e.routine_id
       FROM routine_exercises e
       INNER JOIN workout_routines r ON r.id = e.routine_id AND r.deleted_at IS NULL
       WHERE e.id = ? AND e.deleted_at IS NULL`,
        [input.exerciseId],
      );
      if (!activeExercise) throw new Error('Exercise or routine not found.');
      // When the caller does not pin the number, derive it inside this
      // serialized transaction: two rapid "add set" taps must land on N+1 and
      // N+2, never two rows at N+1 (the table has no UNIQUE(exercise_id,
      // set_number) to catch it). MAX(set_number)+1 keeps numbers unique even
      // after a mid-list delete leaves COUNT below the surviving numbers.
      const maxRow = await transactionDb.getFirstAsync<{ max_number: number | null }>(
        `SELECT MAX(set_number) AS max_number FROM routine_exercise_sets
         WHERE exercise_id = ? AND deleted_at IS NULL`,
        [input.exerciseId],
      );
      const setNumber = input.setNumber ?? (maxRow?.max_number ?? 0) + 1;
      const hasPrescription =
        input.targetRepsMin !== undefined ||
        input.targetRepsMax !== undefined ||
        input.targetLoad !== undefined ||
        input.targetDurationSeconds !== undefined ||
        input.targetDistance !== undefined ||
        input.targetPace !== undefined;
      if (!hasPrescription) {
        await transactionDb.runAsync(
          `INSERT INTO routine_exercise_sets
           (id, exercise_id, set_number, active_seconds, rest_seconds,
            created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
          [id, input.exerciseId, setNumber, input.activeSeconds, input.restSeconds, now, now],
        );
      } else {
        await transactionDb.runAsync(
          `INSERT INTO routine_exercise_sets
           (id, exercise_id, set_number, active_seconds, rest_seconds,
            target_reps_min, target_reps_max, target_load, target_duration_seconds,
            target_distance, target_pace, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            id,
            input.exerciseId,
            setNumber,
            input.activeSeconds,
            input.restSeconds,
            input.targetRepsMin ?? null,
            input.targetRepsMax ?? null,
            input.targetLoad ?? null,
            input.targetDurationSeconds ?? null,
            input.targetDistance ?? null,
            input.targetPace ?? null,
            now,
            now,
          ],
        );
      }
      if (!(await touchWorkoutRoutine(transactionDb, activeExercise.routine_id, now))) {
        throw new Error('Routine was deleted while adding the set.');
      }
      enqueue({
        entity: 'workout_routines',
        id: activeExercise.routine_id,
        updatedAt: now,
        operation: 'update',
      });
      enqueue({ entity: 'routine_exercise_sets', id, updatedAt: now, operation: 'create' });
      return { changed: true, value: undefined };
    },
  });
  return id;
}

export async function listSets(exerciseId: string): Promise<RoutineExerciseSet[]> {
  const db = await getDatabase();
  return db.getAllAsync<RoutineExerciseSet>(
    `SELECT * FROM routine_exercise_sets
     WHERE exercise_id = ? AND deleted_at IS NULL
     ORDER BY set_number ASC`,
    [exerciseId],
  );
}

export interface SetUpdateInput {
  activeSeconds?: number;
  restSeconds?: number;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  targetLoad?: number | null;
  targetDurationSeconds?: number | null;
  targetDistance?: number | null;
  targetPace?: number | null;
}

async function applySetUpdateInTransaction(
  transactionDb: Awaited<ReturnType<typeof getDatabase>>,
  enqueue: (intent: {
    entity: 'workout_routines' | 'routine_exercise_sets';
    id: string;
    updatedAt: string;
    operation: 'update';
  }) => void,
  id: string,
  updates: SetUpdateInput,
  now: string,
  options: { requireExisting: boolean; touchedRoutineIds: Set<string> },
): Promise<boolean> {
  const hasPrescriptionUpdate =
    updates.targetRepsMin !== undefined ||
    updates.targetRepsMax !== undefined ||
    updates.targetLoad !== undefined ||
    updates.targetDurationSeconds !== undefined ||
    updates.targetDistance !== undefined ||
    updates.targetPace !== undefined;
  if (
    updates.activeSeconds === undefined &&
    updates.restSeconds === undefined &&
    !hasPrescriptionUpdate
  ) {
    return false;
  }
  const activeSet = await transactionDb.getFirstAsync<{
    active_seconds: number;
    rest_seconds: number;
    target_reps_min: number | null;
    target_reps_max: number | null;
    target_load: number | null;
    target_duration_seconds: number | null;
    target_distance: number | null;
    target_pace: number | null;
    routine_id: string;
  }>(
    `SELECT s.active_seconds, s.rest_seconds, s.target_reps_min, s.target_reps_max,
            s.target_load, s.target_duration_seconds, s.target_distance, s.target_pace,
            e.routine_id
     FROM routine_exercise_sets s
     INNER JOIN routine_exercises e ON e.id = s.exercise_id AND e.deleted_at IS NULL
     INNER JOIN workout_routines r ON r.id = e.routine_id AND r.deleted_at IS NULL
     WHERE s.id = ? AND s.deleted_at IS NULL`,
    [id],
  );
  if (!activeSet) {
    if (options.requireExisting) {
      throw new Error('Exercise set was deleted while updating.');
    }
    return false;
  }
  // Read and validate the complete current set inside the serialized
  // mutation. Builder timing and prescription fields can be edited from
  // separate controls at nearly the same time; an outside read would let
  // the slower writer restore stale values from the other control.
  const nextActive = updates.activeSeconds ?? activeSet.active_seconds;
  const nextRest = updates.restSeconds ?? activeSet.rest_seconds;
  const timingErr = validateSetTiming(nextActive, nextRest);
  if (timingErr) throw new Error(timingErr);
  const prescription = {
    targetRepsMin:
      updates.targetRepsMin === undefined ? activeSet.target_reps_min : updates.targetRepsMin,
    targetRepsMax:
      updates.targetRepsMax === undefined ? activeSet.target_reps_max : updates.targetRepsMax,
    targetLoad: updates.targetLoad === undefined ? activeSet.target_load : updates.targetLoad,
    targetDurationSeconds:
      updates.targetDurationSeconds === undefined
        ? activeSet.target_duration_seconds
        : updates.targetDurationSeconds,
    targetDistance:
      updates.targetDistance === undefined ? activeSet.target_distance : updates.targetDistance,
    targetPace: updates.targetPace === undefined ? activeSet.target_pace : updates.targetPace,
  };
  assertSetPrescriptionWrite(prescription, {
    storedRepRange: {
      min: activeSet.target_reps_min,
      max: activeSet.target_reps_max,
    },
    repRangeEdited: updates.targetRepsMin !== undefined || updates.targetRepsMax !== undefined,
  });
  const update = hasPrescriptionUpdate
    ? await transactionDb.runAsync(
        `UPDATE routine_exercise_sets
         SET active_seconds = ?, rest_seconds = ?,
             target_reps_min = ?, target_reps_max = ?, target_load = ?,
             target_duration_seconds = ?, target_distance = ?, target_pace = ?,
             updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [
          nextActive,
          nextRest,
          prescription.targetRepsMin,
          prescription.targetRepsMax,
          prescription.targetLoad,
          prescription.targetDurationSeconds,
          prescription.targetDistance,
          prescription.targetPace,
          now,
          id,
        ],
      )
    : await transactionDb.runAsync(
        `UPDATE routine_exercise_sets
         SET active_seconds = ?, rest_seconds = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [nextActive, nextRest, now, id],
      );
  if (update.changes !== 1) {
    if (options.requireExisting) {
      throw new Error('Exercise set could not be updated.');
    }
    return false;
  }
  if (!options.touchedRoutineIds.has(activeSet.routine_id)) {
    if (!(await touchWorkoutRoutine(transactionDb, activeSet.routine_id, now))) {
      throw new Error('Routine was deleted while updating the set.');
    }
    options.touchedRoutineIds.add(activeSet.routine_id);
    enqueue({
      entity: 'workout_routines',
      id: activeSet.routine_id,
      updatedAt: now,
      operation: 'update',
    });
  }
  enqueue({ entity: 'routine_exercise_sets', id, updatedAt: now, operation: 'update' });
  return true;
}

export async function updateSet(id: string, updates: SetUpdateInput): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  const hasPrescriptionUpdate =
    updates.targetRepsMin !== undefined ||
    updates.targetRepsMax !== undefined ||
    updates.targetLoad !== undefined ||
    updates.targetDurationSeconds !== undefined ||
    updates.targetDistance !== undefined ||
    updates.targetPace !== undefined;
  if (
    updates.activeSeconds === undefined &&
    updates.restSeconds === undefined &&
    !hasPrescriptionUpdate
  )
    return;
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const changed = await applySetUpdateInTransaction(transactionDb, enqueue, id, updates, now, {
        requireExisting: false,
        touchedRoutineIds: new Set<string>(),
      });
      return { changed, value: undefined };
    },
  });
}

/**
 * Atomically updates multiple routine sets in a single SQLite transaction so
 * any mid-batch validation or persistence failure rolls back all earlier sets.
 */
export async function updateSetsAtomically(
  entries: readonly { id: string; updates: SetUpdateInput }[],
): Promise<void> {
  if (entries.length === 0) return;
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const touchedRoutineIds = new Set<string>();
      let anyChanged = false;
      for (const entry of entries) {
        const changed = await applySetUpdateInTransaction(
          transactionDb,
          enqueue,
          entry.id,
          entry.updates,
          now,
          { requireExisting: true, touchedRoutineIds },
        );
        if (changed) anyChanged = true;
      }
      return { changed: anyChanged, value: undefined };
    },
  });
}

export async function deleteSet(id: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  const setRow = await db.getFirstAsync<{ routine_id: string }>(
    `SELECT e.routine_id AS routine_id
     FROM routine_exercise_sets s
     INNER JOIN routine_exercises e ON e.id = s.exercise_id
     WHERE s.id = ? AND s.deleted_at IS NULL AND e.deleted_at IS NULL`,
    [id],
  );
  if (!setRow?.routine_id) return;
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        `UPDATE routine_exercise_sets
       SET deleted_at = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL
         AND exercise_id IN (
           SELECT e.id
           FROM routine_exercises e
           INNER JOIN workout_routines r ON r.id = e.routine_id AND r.deleted_at IS NULL
           WHERE e.deleted_at IS NULL
         )`,
        [now, now, id],
      );
      if (result.changes === 0) return { changed: false, value: undefined };
      if (!(await touchWorkoutRoutine(transactionDb, setRow.routine_id, now))) {
        throw new Error('Routine was deleted while deleting the set.');
      }
      enqueue({
        entity: 'workout_routines',
        id: setRow.routine_id,
        updatedAt: now,
        operation: 'update',
      });
      enqueue({ entity: 'routine_exercise_sets', id, updatedAt: now, operation: 'delete' });
      return { changed: true, value: undefined };
    },
  });
}

export async function addDefaultSet(exerciseId: string): Promise<void> {
  // Rest policy (Option A): 0 means intentional no rest. The preference seeds
  // newly created sets; stored per-set values run verbatim thereafter.
  const restSeconds = await loadRestSecondsDefault();
  // setNumber is assigned inside addSet's transaction so concurrent adds
  // cannot collide on the same number.
  await addSet({
    exerciseId,
    activeSeconds: 40,
    restSeconds,
  });
}

export type RoutineWithExercises = WorkoutRoutine & {
  exercises: (RoutineExercise & { sets: RoutineExerciseSet[] })[];
};

export async function getRoutineWithExercises(
  routineId: string,
): Promise<RoutineWithExercises | null> {
  const db = await getDatabase();

  const routine = await db.getFirstAsync<WorkoutRoutine>(
    `SELECT * FROM workout_routines
     WHERE id = ? AND deleted_at IS NULL`,
    [routineId],
  );
  if (!routine) return null;

  const exercises = await db.getAllAsync<RoutineExercise>(
    `SELECT * FROM routine_exercises
     WHERE routine_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, created_at ASC`,
    [routineId],
  );

  const exercisesWithSets = await Promise.all(
    exercises.map(async (ex) => {
      const sets = await db.getAllAsync<RoutineExerciseSet>(
        `SELECT * FROM routine_exercise_sets
         WHERE exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_number ASC`,
        [ex.id],
      );
      return { ...ex, sets };
    }),
  );

  return { ...routine, exercises: exercisesWithSets };
}

/** One recorded set captured during a timed session. */
export type LoggedSessionSetInput = {
  setNumber: number;
  /** null = not recorded (unknown), never a measured zero. */
  weight: number | null;
  /** null = not recorded (unknown). */
  reps: number | null;
  completed: boolean;
  weightUnit?: WorkoutWeightUnit | null;
  durationSeconds?: number | null;
  distance?: number | null;
  pace?: number | null;
  effortValue?: number | null;
  effortScale?: Exclude<WorkoutEffortScale, 'off'> | null;
};

export type LogWorkoutSessionResult = {
  status: 'applied' | 'skipped';
  /** The workout_logs row id when applied; null when skipped (no row written). */
  logId: string | null;
  /** Why the write was skipped, when it was (e.g. 'target_missing' = the
   *  routine is gone). Additive: callers may ignore it. */
  reason?: string | null;
};

/**
 * RA-WRK-07: Validate logged workout set payloads at the data boundary so
 * invalid negative/NaN/non-finite numbers or out-of-range effort ratings can
 * never enter SQLite from any caller.
 */
function assertValidLoggedSessionSet(set: LoggedSessionSetInput, exerciseName: string): void {
  const checkNonNegativeFinite = (value: number | null | undefined, field: string) => {
    if (value == null) return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(
        `Invalid ${field} for ${exerciseName}: must be a non-negative finite number.`,
      );
    }
  };
  checkNonNegativeFinite(set.weight, 'weight');
  checkNonNegativeFinite(set.reps, 'reps');
  checkNonNegativeFinite(set.durationSeconds, 'duration');
  checkNonNegativeFinite(set.distance, 'distance');
  checkNonNegativeFinite(set.pace, 'pace');
  if (set.effortValue != null) {
    if (typeof set.effortValue !== 'number' || !Number.isFinite(set.effortValue)) {
      throw new Error(`Invalid effort value for ${exerciseName}.`);
    }
    if (set.effortScale === 'rpe' && (set.effortValue < 1 || set.effortValue > 10)) {
      throw new Error(`RPE for ${exerciseName} must be between 1 and 10.`);
    }
    if (set.effortScale === 'rir' && (set.effortValue < 0 || set.effortValue > 10)) {
      throw new Error(`RIR for ${exerciseName} must be between 0 and 10.`);
    }
  }
}

export async function logWorkoutSession(input: {
  routineId: string;
  notes?: string;
  exercises: {
    exerciseName: string;
    setsCompleted: number;
    catalogExerciseId?: string | null;
    modality?: WorkoutModality;
    unilateral?: boolean;
    supportsExternalLoad?: boolean;
    /** Per-set provenance rows persisted as workout_session_sets; omitted
     * when the caller has no per-set data (legacy shape still supported). */
    sets?: LoggedSessionSetInput[];
  }[];
  /** Wall-clock session start/end (ISO). NULL = untimed session. */
  startedAt?: string | null;
  endedAt?: string | null;
  /** Explicit active-time duration (whole seconds). When provided it overrides
   *  the wall-clock start→end derivation — used by resumed sessions, where
   *  wall-clock includes time the app was closed. Invalid values fall back to
   *  the derived duration. */
  activeDurationSeconds?: number | null;
}): Promise<LogWorkoutSessionResult> {
  for (const ex of input.exercises) {
    if (!Number.isInteger(ex.setsCompleted) || ex.setsCompleted < 0) {
      throw new Error(`Invalid setsCompleted for ${ex.exerciseName}.`);
    }
    if (ex.sets) {
      for (const s of ex.sets) {
        assertValidLoggedSessionSet(s, ex.exerciseName);
      }
    }
  }
  const db = await getDatabase();
  const logId = createId('wrk');
  const now = nowIso();
  const endedAtMs = Date.parse(input.endedAt ?? '');
  const completedAt = Number.isFinite(endedAtMs) ? new Date(endedAtMs).toISOString() : now;
  const completedDateKey = timestampToLocalDateKey(completedAt);
  const override = input.activeDurationSeconds;
  const durationSeconds =
    typeof override === 'number' && Number.isFinite(override) && override >= 0
      ? Math.round(override)
      : deriveDurationSeconds(input.startedAt ?? null, input.endedAt ?? null);

  let persistedLogEventId: string | null = null;
  const outcome = await runBackupMutation<LogWorkoutSessionResult>({
    db,
    mutate: async (transactionDb, enqueue) => {
      // A retry after a committed save (including concurrent/restarted callers)
      // returns the original log rather than generating a second history row.
      if (input.startedAt) {
        const existing = await transactionDb.getFirstAsync<{ id: string }>(
          'SELECT id FROM workout_logs WHERE routine_id = ? AND started_at = ? LIMIT 1',
          [input.routineId, input.startedAt],
        );
        if (existing) {
          return {
            changed: false,
            value: { status: 'applied', logId: existing.id } satisfies LogWorkoutSessionResult,
          };
        }
      }
      const pending = input.startedAt ? await readWorkoutPendingSave(transactionDb) : null;
      const performedRoutine =
        pending?.routineId === input.routineId && pending.startedAtIso === input.startedAt
          ? pending.routineSnapshot
          : undefined;
      const record = await insertWorkoutLogRecord({
        db: transactionDb,
        logId,
        routineId: input.routineId,
        notes: input.notes ?? null,
        completedAtIso: completedAt,
        createdAtIso: now,
        startedAtIso: input.startedAt ?? null,
        endedAtIso: input.endedAt ?? null,
        durationSeconds,
        // Completed sessions retain their performed routine even if its live
        // template was subsequently soft-deleted. Ordinary/legacy writes retain
        // the active-routine requirement.
        requireActiveRoutine: !performedRoutine,
        ...(performedRoutine ? { routineNameSnapshot: performedRoutine.name } : {}),
        enqueue,
      });

      if (record.status !== 'applied')
        return {
          changed: false,
          value: {
            status: record.status,
            logId: null,
            reason: record.reason,
          } satisfies LogWorkoutSessionResult,
        };

      for (const ex of input.exercises) {
        const exId = createId('wsex');
        if (
          ex.catalogExerciseId === undefined &&
          ex.modality === undefined &&
          ex.unilateral === undefined &&
          ex.supportsExternalLoad === undefined
        ) {
          await transactionDb.runAsync(
            `INSERT INTO workout_session_exercises
               (id, log_id, exercise_name, sets_completed, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            [exId, logId, ex.exerciseName, ex.setsCompleted, now],
          );
        } else {
          const supportsExternalLoad =
            ex.supportsExternalLoad === undefined
              ? ex.catalogExerciseId
                ? ex.modality === 'weighted_strength'
                : true
              : ex.supportsExternalLoad;
          await transactionDb.runAsync(
            `INSERT INTO workout_session_exercises
               (id, log_id, exercise_name, sets_completed, catalog_exercise_id, modality,
                unilateral, supports_external_load, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              exId,
              logId,
              ex.exerciseName,
              ex.setsCompleted,
              ex.catalogExerciseId ?? null,
              ex.modality ?? 'timed',
              ex.unilateral ? 1 : 0,
              supportsExternalLoad ? 1 : 0,
              now,
            ],
          );
        }
        enqueue({
          entity: 'workout_session_exercises',
          id: exId,
          updatedAt: now,
          operation: 'create',
        });
        for (const set of ex.sets ?? []) {
          const setId = createId('sset');
          const hasModalityData =
            set.weightUnit !== undefined ||
            set.durationSeconds !== undefined ||
            set.distance !== undefined ||
            set.pace !== undefined ||
            set.effortValue !== undefined ||
            set.effortScale !== undefined;
          if (!hasModalityData) {
            await transactionDb.runAsync(
              `INSERT INTO workout_session_sets
                 (id, session_exercise_id, set_number, weight, reps, weight_unit, completed, created_at)
               VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
              [setId, exId, set.setNumber, set.weight, set.reps, set.completed ? 1 : 0, now],
            );
          } else {
            await transactionDb.runAsync(
              `INSERT INTO workout_session_sets
                 (id, session_exercise_id, set_number, weight, reps, weight_unit, completed,
                  duration_seconds, distance, pace, effort_value, effort_scale, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                setId,
                exId,
                set.setNumber,
                set.weight,
                set.reps,
                set.weightUnit ?? null,
                set.completed ? 1 : 0,
                set.durationSeconds ?? null,
                set.distance ?? null,
                set.pace ?? null,
                set.effortValue ?? null,
                set.effortScale ?? null,
                now,
              ],
            );
          }
          enqueue({
            entity: 'workout_session_sets',
            id: setId,
            updatedAt: now,
            operation: 'create',
          });
        }
      }
      const routineRowInTx = await transactionDb.getFirstAsync<{ name: string }>(
        'SELECT name FROM workout_routines WHERE id = ?',
        [input.routineId],
      );
      persistedLogEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(
        transactionDb,
        {
          feature: 'workout',
          entityType: 'workout_routine',
          entityId: input.routineId,
          triggerType: 'workout.completed',
          sourceRecordId: logId,
          sourceDateKey: completedDateKey,
          occurredAt: completedAt,
          label: routineRowInTx?.name ?? 'Workout',
        },
      );
      return {
        changed: true,
        value: {
          status: 'applied',
          logId,
        } satisfies LogWorkoutSessionResult,
      };
    },
  });
  if (outcome.value.status === 'applied') {
    emitSectionRefresh(['workout']);
    try {
      const routineRow = await db.getFirstAsync<{ name: string }>(
        'SELECT name FROM workout_routines WHERE id = ?',
        [input.routineId],
      );
      await linkedActionsEngine.processSourceAction({
        ...(persistedLogEventId ? { eventId: persistedLogEventId } : {}),
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: input.routineId,
        triggerType: 'workout.completed',
        sourceRecordId: outcome.value.logId,
        sourceDateKey: completedDateKey,
        occurredAt: completedAt,
        label: routineRow?.name ?? 'Workout',
      });
    } catch (error) {
      console.warn(
        '[linked-actions] workout.completed dispatch failed after logWorkoutSession',
        error,
      );
    }
  }
  return outcome.value;
}

export async function logWorkoutFromLinkedAction(input: {
  id: string;
  routineId: string;
  notes?: string | null;
  /**
   * Instant the producing source action happened. Replayed dispatches (startup
   * recovery after a crash) run later than the user's act; stamping the replay
   * clock would date the session — and its reward — to the wrong day.
   */
  completedAtIso?: string;
  executionId?: string;
}): Promise<LinkedActionEffectAdapterResult> {
  const db = await getDatabase();
  const now = input.completedAtIso ?? nowIso();
  const outcome = await runBackupMutation<CompleteRoutineResult & { executionFinalized?: boolean }>(
    {
      db,
      mutate: async (transactionDb, enqueue) => {
        if (input.executionId) {
          const activeRoutine = await transactionDb.getFirstAsync<{ id: string; name: string }>(
            `SELECT id, name FROM workout_routines WHERE id = ? AND deleted_at IS NULL`,
            [input.routineId],
          );
          if (!activeRoutine) {
            return {
              changed: false,
              value: {
                status: 'skipped',
                reason: 'target_missing',
                routineName: null,
                logId: null,
              },
            };
          }
          const finalized = await markLinkedActionExecutionAppliedInTransaction(
            transactionDb,
            input.executionId,
          );
          if (!finalized) {
            return {
              changed: false,
              value: {
                status: 'skipped',
                reason: 'source_cancelled',
                routineName: activeRoutine.name,
                logId: null,
                executionFinalized: true,
              },
            };
          }
        }
        const record = await insertWorkoutLogRecord({
          db: transactionDb,
          logId: input.id,
          routineId: input.routineId,
          notes: input.notes ?? null,
          completedAtIso: now,
          createdAtIso: now,
          // Linked-action completions record no timed session.
          startedAtIso: null,
          endedAtIso: null,
          durationSeconds: null,
          requireActiveRoutine: true,
          enqueue,
        });
        const applied = record.status === 'applied';
        return {
          changed: applied,
          value: {
            status: record.status,
            reason: record.reason,
            routineName: record.routineName,
            logId: applied ? input.id : null,
            ...(applied && input.executionId ? { executionFinalized: true } : {}),
          },
        };
      },
    },
  );

  const record = outcome.value;
  if (record.status !== 'applied') {
    return {
      status: 'skipped',
      reason: record.reason ?? 'target_missing',
      ...(record.routineName ? { targetLabel: record.routineName } : {}),
      ...(record.executionFinalized ? { executionFinalized: true } : {}),
    };
  }

  return {
    status: 'applied',
    targetLabel: record.routineName ?? undefined,
    producedEntityType: 'workout_log',
    producedEntityId: input.id,
    ...(record.executionFinalized ? { executionFinalized: true } : {}),
  };
}

/**
 * Restore-only import functions. Plain INSERT OR REPLACE preserving ids,
 * ordering, timings, tombstones, and timestamps — data reconstruction only;
 * no workout-completion events, no linked actions.
 */
export async function applyRemoteWorkoutRoutines(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutRoutine[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_routines (
         id, name, description, goal_tag, created_at, updated_at, deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.name,
        row.description,
        row.goal_tag ?? null,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteRoutineExercises(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: RoutineExercise[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO routine_exercises (
         id, routine_id, name, sort_order, catalog_exercise_id, modality, unilateral,
         supports_external_load, notes, superset_group,
         progression_mode, progression_increment, progression_min_reps, progression_max_reps,
         created_at, updated_at, deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.routine_id,
        row.name,
        row.sort_order,
        row.catalog_exercise_id ?? null,
        row.modality ?? 'timed',
        row.unilateral ?? 0,
        row.supports_external_load ??
          (row.catalog_exercise_id ? (row.modality === 'weighted_strength' ? 1 : 0) : 1),
        row.notes ?? null,
        row.superset_group ?? null,
        row.progression_mode ?? 'none',
        row.progression_increment ?? null,
        row.progression_min_reps ?? null,
        row.progression_max_reps ?? null,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteRoutineExerciseSets(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: RoutineExerciseSet[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO routine_exercise_sets (
         id, exercise_id, set_number, active_seconds, rest_seconds,
         target_reps_min, target_reps_max, target_load, target_duration_seconds,
         target_distance, target_pace, created_at, updated_at, deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.exercise_id,
        row.set_number,
        row.active_seconds,
        row.rest_seconds,
        row.target_reps_min ?? null,
        row.target_reps_max ?? null,
        row.target_load ?? null,
        row.target_duration_seconds ?? null,
        row.target_distance ?? null,
        row.target_pace ?? null,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteWorkoutLogs(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutLog[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_logs (
         id, routine_id, notes, completed_at, created_at,
         started_at, ended_at, duration_seconds, routine_name
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.routine_id,
        row.notes,
        row.completed_at,
        row.created_at,
        // Legacy rows predate real session timing; absent = NULL (untimed).
        row.started_at ?? null,
        row.ended_at ?? null,
        row.duration_seconds ?? null,
        row.routine_name ?? null,
      ],
    );
  }
}

export async function applyRemoteWorkoutSessionSets(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutSessionSet[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_session_sets (
         id, session_exercise_id, set_number, weight, reps, weight_unit,
         completed, duration_seconds, distance, pace, effort_value, effort_scale, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.session_exercise_id,
        row.set_number,
        row.weight,
        row.reps,
        row.weight_unit,
        row.completed,
        row.duration_seconds ?? null,
        row.distance ?? null,
        row.pace ?? null,
        row.effort_value ?? null,
        row.effort_scale ?? null,
        row.created_at,
      ],
    );
  }
}

export async function applyRemoteWorkoutSessionExercises(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutSessionExercise[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_session_exercises (
         id, log_id, exercise_name, sets_completed, catalog_exercise_id, modality,
         unilateral, supports_external_load, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.log_id,
        row.exercise_name,
        row.sets_completed,
        row.catalog_exercise_id ?? null,
        row.modality ?? 'timed',
        row.unilateral ?? 0,
        row.supports_external_load ??
          (row.catalog_exercise_id ? (row.modality === 'weighted_strength' ? 1 : 0) : 1),
        row.created_at,
      ],
    );
  }
}

/** Get routine names by their IDs. Used by the weekly review summary. */
export async function getRoutineNamesByIds(ids: string[]): Promise<{ id: string; name: string }[]> {
  if (ids.length === 0) return [];
  const db = await getDatabase();
  return db.getAllAsync<{ id: string; name: string }>(
    `SELECT id, name FROM workout_routines WHERE id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
}

// --- History detail ---

export type WorkoutLogDetail = {
  log: WorkoutLog;
  routineName: string | null;
  exercises: WorkoutSessionExercise[];
  /** Real per-set rows for this log; empty for quick-complete/legacy logs. */
  sets: WorkoutSessionSet[];
};

/** Full per-session detail: log header plus its workout_session_exercises and
 * workout_session_sets rows (legacy logs without set rows read as `sets: []`). */
export async function getWorkoutLogDetail(logId: string): Promise<WorkoutLogDetail | null> {
  const db = await getDatabase();
  const log = await db.getFirstAsync<WorkoutLog>(`SELECT * FROM workout_logs WHERE id = ?`, [
    logId,
  ]);
  if (!log) return null;
  const routine = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM workout_routines WHERE id = ?`,
    [log.routine_id],
  );
  const rawExercises = await db.getAllAsync<WorkoutSessionExercise>(
    `SELECT * FROM workout_session_exercises
     WHERE log_id = ?
     ORDER BY created_at ASC, id ASC`,
    [logId],
  );
  // Migration 22 gives the new modality column a safe timed default. A
  // legacy free-text session has no catalog identity, however, and must stay
  // on the historic weight/reps interpretation for PRs and history display.
  const exercises = rawExercises.map((exercise) =>
    exercise.catalog_exercise_id ? exercise : { ...exercise, modality: undefined },
  );
  const sets =
    exercises.length > 0
      ? await db.getAllAsync<WorkoutSessionSet>(
          `SELECT s.* FROM workout_session_sets s
           INNER JOIN workout_session_exercises e ON e.id = s.session_exercise_id
           WHERE e.log_id = ?
           ORDER BY e.created_at ASC, e.id ASC, s.set_number ASC`,
          [logId],
        )
      : [];
  // Prefer the immutable snapshot written with guided/quick logs. Legacy rows
  // have no snapshot and continue to fall back to the current routine name.
  return { log, routineName: log.routine_name ?? routine?.name ?? null, exercises, sets };
}

/**
 * Newest-first recorded weighted sets across all sessions — the seeding
 * source for per-set weight/reps entry defaults during a new session.
 * Bounded; only completed sets with both values recorded qualify.
 */
export async function listRecentLoggedSets(): Promise<
  {
    exerciseName: string;
    catalogExerciseId: string | null;
    setNumber: number;
    weight: number;
    weightUnit: WorkoutWeightUnit | null;
    reps: number;
  }[]
> {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT e.exercise_name AS exerciseName,
            e.catalog_exercise_id AS catalogExerciseId,
            s.set_number AS setNumber,
            s.weight AS weight,
            s.weight_unit AS weightUnit,
            s.reps AS reps
     FROM workout_session_sets s
     INNER JOIN workout_session_exercises e ON e.id = s.session_exercise_id
     WHERE s.completed = 1 AND s.weight IS NOT NULL AND s.reps IS NOT NULL
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT 500`,
  );
}

/**
 * Newest-first per-set outcomes for progression. Unlike the entry-prefill
 * helper above, this deliberately keeps skipped and unknown sets so the
 * progression reducer can hold instead of mistaking incomplete work for a
 * successful session.
 */
export type RecentWorkoutSetOutcome = {
  logId: string;
  completedAt: string;
  exerciseName: string;
  catalogExerciseId: string | null;
  modality: WorkoutModality | null;
  setNumber: number;
  weight: number | null;
  weightUnit: WorkoutWeightUnit | null;
  reps: number | null;
  completed: 0 | 1;
  durationSeconds: number | null;
  distance: number | null;
};

export async function listRecentWorkoutSetOutcomes(
  limit = 500,
): Promise<RecentWorkoutSetOutcome[]> {
  const db = await getDatabase();
  return db.getAllAsync<RecentWorkoutSetOutcome>(
    `SELECT l.id AS logId,
            l.completed_at AS completedAt,
            e.exercise_name AS exerciseName,
            e.catalog_exercise_id AS catalogExerciseId,
            e.modality AS modality,
            s.set_number AS setNumber,
            s.weight AS weight,
            s.weight_unit AS weightUnit,
            s.reps AS reps,
            s.completed AS completed,
            s.duration_seconds AS durationSeconds,
            s.distance AS distance
     FROM workout_session_sets s
     INNER JOIN workout_session_exercises e ON e.id = s.session_exercise_id
     INNER JOIN workout_logs l ON l.id = e.log_id
     ORDER BY l.completed_at DESC, s.created_at DESC, s.id DESC
     LIMIT ?`,
    [Math.max(1, Math.min(2_000, Math.floor(limit)))],
  );
}

/**
 * Recorded weighted sets for the given exercise names across prior sessions —
 * the history side of new-PR comparison. Only completed sets with both values
 * recorded qualify; call BEFORE inserting the current session's log so it is
 * excluded by construction.
 */
export async function listLoggedSetsForExerciseNames(
  exerciseNames: string[],
  catalogExerciseIds: string[] = [],
): Promise<
  {
    exerciseName: string;
    catalogExerciseId: string | null;
    weight: number;
    weightUnit: WorkoutWeightUnit | null;
    reps: number;
  }[]
> {
  if (exerciseNames.length === 0 && catalogExerciseIds.length === 0) return [];
  const db = await getDatabase();
  const namePlaceholders = exerciseNames.map(() => '?').join(', ');
  const catalogPlaceholders = catalogExerciseIds.map(() => '?').join(', ');
  const identityClause =
    catalogExerciseIds.length > 0
      ? `(e.catalog_exercise_id IN (${catalogPlaceholders}) OR
          (e.catalog_exercise_id IS NULL AND e.exercise_name IN (${namePlaceholders || "''"})))`
      : `e.exercise_name IN (${namePlaceholders})`;
  return db.getAllAsync(
    `SELECT e.exercise_name AS exerciseName,
            e.catalog_exercise_id AS catalogExerciseId,
            s.weight AS weight,
            s.weight_unit AS weightUnit,
            s.reps AS reps
     FROM workout_session_sets s
     INNER JOIN workout_session_exercises e ON e.id = s.session_exercise_id
     WHERE s.completed = 1 AND s.weight IS NOT NULL AND s.reps IS NOT NULL
       AND ${identityClause}
     ORDER BY s.created_at DESC, s.id DESC`,
    catalogExerciseIds.length > 0 ? [...catalogExerciseIds, ...exerciseNames] : exerciseNames,
  );
}

/**
 * Bounded per-session set totals for a local date-key range.
 * Used by the volume-per-week chart; one row per session.
 */
export async function listSessionTotalsForRange(
  startDateKey: string,
  endDateKey: string,
): Promise<{ id: string; completedAt: string; totalSets: number }[]> {
  const db = await getDatabase();
  const { startUtcIso, endUtcExclusiveIso } = getUtcIsoRangeForLocalDateKeys(
    startDateKey,
    endDateKey,
  );
  return db.getAllAsync<{ id: string; completedAt: string; totalSets: number }>(
    `SELECT l.id AS id,
            l.completed_at AS completedAt,
            COALESCE(SUM(e.sets_completed), 0) AS totalSets
     FROM workout_logs l
     LEFT JOIN workout_session_exercises e ON e.log_id = l.id
     WHERE l.completed_at >= ? AND l.completed_at < ?
     GROUP BY l.id, l.completed_at
     ORDER BY l.completed_at DESC`,
    [startUtcIso, endUtcExclusiveIso],
  );
}

// --- Routine duplication ---

/**
 * Duplicate a routine ("use as template"): creates a new routine copying
 * routine_exercises and routine_exercise_sets. ONE transaction — the old
 * version built the copy through N+1 separate transactions (one shell + one
 * per exercise + one per set), so a mid-copy failure left a silently
 * truncated, "valid-looking" routine. Every copied row still carries its own
 * durable create intent. Returns the new routine id, or null when the source
 * routine no longer exists.
 */
export async function duplicateRoutine(routineId: string): Promise<string | null> {
  const db = await getDatabase();
  const source = await getRoutineWithExercises(routineId);
  if (!source) return null;

  const newId = createId('wrk');
  const now = nowIso();
  // The system-generated ` (copy)` suffix can push a valid long source name
  // past the 100-char write contract; truncate the source part (keeping the
  // marker) instead of landing an over-long row via this direct SQL path.
  const newName =
    `${source.name} (copy)`.length <= 100
      ? `${source.name} (copy)`
      : `${source.name.slice(0, 93).trimEnd()} (copy)`;
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      await transactionDb.runAsync(
        'INSERT INTO workout_routines (id, name, description, goal_tag, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
        [newId, newName, source.description, source.goal_tag ?? null, now, now],
      );
      enqueue({ entity: 'workout_routines', id: newId, updatedAt: now, operation: 'create' });
      for (const exercise of source.exercises) {
        const exerciseId = createId('ex');
        await transactionDb.runAsync(
          `INSERT INTO routine_exercises
             (id, routine_id, name, sort_order, catalog_exercise_id, modality, unilateral,
              supports_external_load, notes,
              superset_group, progression_mode, progression_increment, progression_min_reps,
              progression_max_reps, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            exerciseId,
            newId,
            exercise.name,
            exercise.sort_order ?? 0,
            exercise.catalog_exercise_id ?? null,
            exercise.modality ?? 'timed',
            // Same normalization the old addExercise-based copy applied.
            exercise.unilateral === 1 ? 1 : 0,
            (
              exercise.supports_external_load === undefined
                ? exercise.catalog_exercise_id
                  ? exercise.modality === 'weighted_strength'
                  : true
                : exercise.supports_external_load === 1
            )
              ? 1
              : 0,
            exercise.notes ?? null,
            exercise.superset_group ?? null,
            exercise.progression_mode ?? 'none',
            exercise.progression_increment ?? null,
            exercise.progression_min_reps ?? null,
            exercise.progression_max_reps ?? null,
            now,
            now,
          ],
        );
        enqueue({
          entity: 'routine_exercises',
          id: exerciseId,
          updatedAt: now,
          operation: 'create',
        });
        for (const set of exercise.sets) {
          const setId = createId('eset');
          await transactionDb.runAsync(
            `INSERT INTO routine_exercise_sets
               (id, exercise_id, set_number, active_seconds, rest_seconds,
                target_reps_min, target_reps_max, target_load, target_duration_seconds,
                target_distance, target_pace, created_at, updated_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
            [
              setId,
              exerciseId,
              set.set_number ?? 0,
              set.active_seconds ?? 0,
              set.rest_seconds ?? 0,
              set.target_reps_min ?? null,
              set.target_reps_max ?? null,
              set.target_load ?? null,
              set.target_duration_seconds ?? null,
              set.target_distance ?? null,
              set.target_pace ?? null,
              now,
              now,
            ],
          );
          enqueue({
            entity: 'routine_exercise_sets',
            id: setId,
            updatedAt: now,
            operation: 'create',
          });
        }
      }
      return { changed: true, value: undefined };
    },
  });
  return newId;
}

// ---------------------------------------------------------------------------
// Active session draft (app_meta `workout.active_session_draft`). Local
// operational state only — deliberately not part of the backup allowlist
// (a restored device has no live workout to resume).
// ---------------------------------------------------------------------------

/** In-progress session state persisted for resume after an app restart.
 *  Dispositions, entered weight/reps, and remaining seconds ride along so a
 *  resumed session replays exactly what was recorded before the restart.
 *  Drafts written before these fields existed (legacy shape) stay restorable:
 *  a resumed legacy draft reconstructs at the saved cursor with prior phases
 *  counted as completed and their measurements unrecorded. */
export type WorkoutSessionDraft = {
  routineId: string;
  /** Template as performed; absent only in legacy drafts whose identity is ambiguous. */
  routineSnapshot?: RoutineWithExercises;
  notes?: string;
  effortScale?: WorkoutEffortScale;
  /** The weight unit the entered measurements were TYPED in. A kg ↔ lb
   *  preference change between Start and Resume must never reinterpret the raw
   *  digits (100 entered as kg is not 100 lb). Absent only in legacy drafts,
   *  which keep the live preference (the pre-existing behaviour). */
  weightUnit?: WorkoutWeightUnit;
  /** ISO timestamp of the session's first Start press. */
  startedAtIso: string;
  /** Index into the routine's timer-phase sequence. */
  phaseIndex: number;
  /** Active-time seconds already elapsed when the draft was written. */
  elapsedAdjustSeconds?: number;
  /** Per-phase outcome keyed by stringified sequence index. */
  dispositions?: Record<string, 'completed' | 'skipped'>;
  /** Entered measurements keyed by stringified sequence index of each active phase. */
  enteredSets?: Record<
    string,
    {
      weight: string;
      reps: string;
      duration?: string;
      distance?: string;
      pace?: string;
      effort?: string;
    }
  >;
  /** Seconds left on the phase at `phaseIndex` when the draft was written. */
  remainingSeconds?: number;
  /** Session-local added sets by stringified engine exercise index. */
  addedSets?: Record<string, number>;
};

type PhaseDispositionValue = 'completed' | 'skipped';

function normalizeDispositionMap(
  value: unknown,
): Record<string, PhaseDispositionValue> | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const out: Record<string, PhaseDispositionValue> = {};
  let any = false;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if ((raw === 'completed' || raw === 'skipped') && key.length > 0) {
      out[key] = raw;
      any = true;
    }
  }
  return any ? out : undefined;
}

function normalizeEnteredSetMap(value: unknown):
  | Record<
      string,
      {
        weight: string;
        reps: string;
        duration?: string;
        distance?: string;
        pace?: string;
        effort?: string;
      }
    >
  | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const out: Record<
    string,
    {
      weight: string;
      reps: string;
      duration?: string;
      distance?: string;
      pace?: string;
      effort?: string;
    }
  > = {};
  let any = false;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const entry = raw as Record<string, unknown>;
    if (typeof entry.weight === 'string' && typeof entry.reps === 'string' && key.length > 0) {
      out[key] = {
        weight: entry.weight,
        reps: entry.reps,
        ...(typeof entry.duration === 'string' ? { duration: entry.duration } : {}),
        ...(typeof entry.distance === 'string' ? { distance: entry.distance } : {}),
        ...(typeof entry.pace === 'string' ? { pace: entry.pace } : {}),
        ...(typeof entry.effort === 'string' ? { effort: entry.effort } : {}),
      };
      any = true;
    }
  }
  return any ? out : undefined;
}

function normalizeAddedSetMap(value: unknown): Record<string, number> | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const out: Record<string, number> = {};
  let any = false;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (key.length > 0 && typeof raw === 'number' && Number.isInteger(raw) && raw > 0) {
      out[key] = Math.min(50, raw);
      any = true;
    }
  }
  return any ? out : undefined;
}

function normalizeWorkoutSessionDraft(value: unknown): WorkoutSessionDraft | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.routineId !== 'string' || candidate.routineId.length === 0) return null;
  if (typeof candidate.startedAtIso !== 'string') return null;
  if (Number.isNaN(new Date(candidate.startedAtIso).getTime())) return null;
  if (
    typeof candidate.phaseIndex !== 'number' ||
    !Number.isInteger(candidate.phaseIndex) ||
    candidate.phaseIndex < 0
  ) {
    return null;
  }
  const elapsed = candidate.elapsedAdjustSeconds;
  const dispositions = normalizeDispositionMap(candidate.dispositions);
  const enteredSets = normalizeEnteredSetMap(candidate.enteredSets);
  const remainingSeconds = candidate.remainingSeconds;
  const addedSets = normalizeAddedSetMap(candidate.addedSets);
  const routineSnapshot = normalizePendingRoutineSnapshot(candidate.routineSnapshot);
  if (candidate.routineSnapshot !== undefined && !routineSnapshot) return null;
  if (routineSnapshot && routineSnapshot.id !== candidate.routineId) return null;
  return {
    routineId: candidate.routineId,
    ...(routineSnapshot ? { routineSnapshot } : {}),
    ...(typeof candidate.notes === 'string' ? { notes: candidate.notes } : {}),
    ...(candidate.effortScale === 'off' ||
    candidate.effortScale === 'rir' ||
    candidate.effortScale === 'rpe'
      ? { effortScale: candidate.effortScale }
      : {}),
    ...(candidate.weightUnit === 'kg' || candidate.weightUnit === 'lb'
      ? { weightUnit: candidate.weightUnit }
      : {}),
    startedAtIso: candidate.startedAtIso,
    phaseIndex: candidate.phaseIndex,
    ...(typeof elapsed === 'number' && Number.isFinite(elapsed) && elapsed >= 0
      ? { elapsedAdjustSeconds: Math.round(elapsed) }
      : {}),
    ...(dispositions ? { dispositions } : {}),
    ...(enteredSets ? { enteredSets } : {}),
    ...(typeof remainingSeconds === 'number' &&
    Number.isFinite(remainingSeconds) &&
    remainingSeconds >= 0
      ? { remainingSeconds: Math.round(remainingSeconds) }
      : {}),
    ...(addedSets ? { addedSets } : {}),
  };
}

/** Read the resumable workout draft, or null when no session is in flight. */
/**
 * RA-WRK-05: True when `workout.active_session_draft` contains non-null data
 * that fails JSON parsing or draft normalization. Never throws.
 */
export async function hasCorruptedWorkoutSessionDraft(): Promise<boolean> {
  const db = await getDatabase();
  const encoded = await getAppMetaText(db, appMetaKeys.workoutActiveSessionDraft);
  if (encoded === null) return false;
  try {
    const parsed = JSON.parse(encoded) as unknown;
    return normalizeWorkoutSessionDraft(parsed) === null;
  } catch {
    return true;
  }
}

/**
 * Create all editable routines, exercises, and default prescribed sets from a
 * starter template pack (`Full Body`, `Upper / Lower`, `Push / Pull / Legs`).
 */
export async function createStarterTemplatePack(pack: StarterTemplatePack): Promise<string[]> {
  const createdRoutineIds: string[] = [];
  for (const routine of pack.routines) {
    const beforeIds = new Set((await listRoutines()).map((r) => r.id));
    await addRoutine(routine.name, routine.description, routine.goalTag);
    const created = (await listRoutines()).find((r) => !beforeIds.has(r.id));
    if (!created) continue;
    const routineId = created.id;
    createdRoutineIds.push(routineId);
    for (let idx = 0; idx < routine.exercises.length; idx++) {
      const ex = routine.exercises[idx];
      const exerciseId = await addExercise({
        routineId,
        name: ex.exerciseName,
        sortOrder: idx + 1,
        catalogExerciseId: ex.catalogExerciseId,
        modality: ex.modality,
        progressionMode: ex.modality === 'weighted_strength' ? 'double' : 'none',
        progressionMinReps: ex.repsMin,
        progressionMaxReps: ex.repsMax,
      });
      for (let s = 0; s < ex.targetSets; s++) {
        await addSet({
          exerciseId,
          activeSeconds: ex.targetDurationSeconds ?? 45,
          restSeconds: ex.restSeconds,
          targetRepsMin: ex.repsMin,
          targetRepsMax: ex.repsMax,
          targetDurationSeconds: ex.targetDurationSeconds ?? null,
        });
      }
    }
  }
  return createdRoutineIds;
}

export async function getWorkoutSessionDraft(): Promise<WorkoutSessionDraft | null> {
  const db = await getDatabase();
  return readWorkoutSessionDraft(db);
}

async function readWorkoutSessionDraft(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<WorkoutSessionDraft | null> {
  const encoded = await getAppMetaText(db, appMetaKeys.workoutActiveSessionDraft);
  if (encoded === null) return null;
  const draft = normalizeWorkoutSessionDraft(JSON.parse(encoded) as unknown);
  if (!draft) throw new Error('The workout draft could not be read.');
  return draft;
}

/** Persist this session without replacing another unfinished session. */
export async function saveWorkoutSessionDraft(draft: WorkoutSessionDraft): Promise<void> {
  const normalized = normalizeWorkoutSessionDraft(draft);
  if (!normalized) throw new Error('Invalid workout draft.');
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (transactionDb) => {
    const existing = await readWorkoutSessionDraft(transactionDb);
    if (
      existing &&
      (existing.routineId !== normalized.routineId ||
        existing.startedAtIso !== normalized.startedAtIso)
    ) {
      throw new Error('Resume or discard the existing workout before starting another.');
    }
    await setAppMetaJson(transactionDb, appMetaKeys.workoutActiveSessionDraft, normalized);
  });
  notifyActiveSessionChanged();
}

/** Clear the draft on finish, abandon, or discard. */
export async function clearWorkoutSessionDraft(
  expected?: Pick<WorkoutSessionDraft, 'routineId' | 'startedAtIso'>,
): Promise<void> {
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (transactionDb) => {
    if (expected) {
      const current = await readWorkoutSessionDraft(transactionDb);
      if (
        !current ||
        current.routineId !== expected.routineId ||
        current.startedAtIso !== expected.startedAtIso
      )
        return;
    }
    await deleteAppMetaKey(transactionDb, appMetaKeys.workoutActiveSessionDraft);
  });
  notifyActiveSessionChanged();
}

/**
 * A workout session that reached the summary but has no committed log yet
 * (`AUD-SH04-A`/`B`).
 *
 * This is the recovery payload, not a cache: it carries everything the user
 * entered so a failed save, a skipped save or a process kill cannot discard a
 * workout they actually performed. It survives until a committed log identity
 * exists (`saveWorkoutPendingSave` is cleared only after the log commits) or the
 * user explicitly discards.
 */
export type WorkoutPendingSave = {
  routineId: string;
  /** ISO timestamp of the session's first Start press (stable identity). */
  startedAtIso: string;
  /** When the workout ended. Absent in drafts created before this was recorded. */
  endedAtIso?: string;
  /**
   * The phase cursor the session had reached when the summary was entered.
   *
   * `AUD-SH04-A`: re-opening a finished session MUST restore this cursor. The
   * per-set collectors only walk phases up to `completedUpToIndex`, so a
   * reopened session at cursor 0 re-saved only the first exercise and silently
   * dropped every later one.
   */
  phaseIndex: number;
  /** Active-time seconds accumulated when the summary was reached. */
  elapsedSeconds: number;
  /** Every entered measurement, keyed by stringified sequence index. */
  enteredSets: Record<
    string,
    {
      weight: string;
      reps: string;
      duration?: string;
      distance?: string;
      pace?: string;
      effort?: string;
    }
  >;
  /** Per-phase outcomes keyed by stringified sequence index. */
  dispositions: Record<string, 'completed' | 'skipped'>;
  /** Session-local added sets by stringified engine exercise index. */
  addedSets?: Record<string, number>;
  /**
   * The PERFORMED routine's exercise identity, in sequence order
   * (`AUD-SH09-A`, review finding 2).
   *
   * Recovery used to rebuild the sequence from the CURRENT routine's exercise
   * list while measurements stayed indexed by the old positions. Reordering,
   * adding or removing exercises before retrying the save then misattributed or
   * dropped the user's measurements. Persisting the performed identity lets
   * recovery attribute each measurement to the exercise the user actually did,
   * and lets the summary name it even when the routine has since changed.
   */
  exerciseNames: string[];
  /** Display name of the routine as performed (a snapshot, not a live lookup). */
  routineName: string;
  /** Immutable template as performed. Added sets remain in `addedSets`, so
   * replaying this base snapshot reconstructs the identical phase indices.
   * Absent only for older payloads that did not retain enough identity. */
  routineSnapshot?: RoutineWithExercises;
  notes?: string;
  effortScale?: WorkoutEffortScale;
  /** The weight unit the entered measurements were typed in. Recovery must
   *  save them in THIS unit, whatever the preference has become since. Absent
   *  only in payloads written before it was recorded (live preference). */
  weightUnit?: WorkoutWeightUnit;
  /** Last save error surfaced to the user, for an honest resume message. */
  lastError?: string;
  /** When this recovery state was last written. */
  updatedAt: string;
};

/**
 * Reconcile a pending-save state against committed logs (`AUD-SH04-C`).
 *
 * A crash can land AFTER `logWorkoutSession` committed but BEFORE the pending
 * state was cleared. On the next mount, blindly retrying would insert a second
 * log and a second reward; blindly clearing would silently discard the user's
 * recovery data. This resolves the ambiguity using the log's own identity:
 *
 *   - a committed log for the same routine at the same `started_at` means the
 *     save already happened, so the pending state is cleared and the caller is
 *     told the session is already saved (no duplicate insert);
 *   - otherwise the pending state is still real and must be offered/resaved.
 *
 * @param state the pending-save recovery state
 * @returns `saved` when a matching committed log exists (state already cleared),
 *   or `pending` when the recovery state still needs a save attempt
 */
export async function reconcileWorkoutPendingSave(
  state: WorkoutPendingSave,
): Promise<{ status: 'saved'; logId: string } | { status: 'pending' }> {
  const db = await getDatabase();
  // Identity, not a time window: `logWorkoutSession` records the session's
  // original `started_at`, so an exact match on (routine, started_at) is the
  // only evidence that THIS pending session already committed. A looser window
  // would silently consume an unrelated later log.
  const match = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM workout_logs WHERE routine_id = ? AND started_at = ? ORDER BY completed_at ASC LIMIT 1`,
    [state.routineId, state.startedAtIso],
  );
  if (match?.id) {
    // The log committed before the pending state was cleared: finish the
    // cleanup instead of duplicating work or resurrecting an older draft.
    await clearWorkoutPendingSave(state);
    return { status: 'saved', logId: match.id };
  }
  return { status: 'pending' };
}

async function readWorkoutPendingSave(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<WorkoutPendingSave | null> {
  // Safety state must distinguish an absent record from an unreadable or
  // malformed one. The general best-effort app_meta getter erases that fact.
  const encoded = await getAppMetaText(db, appMetaKeys.workoutPendingSave);
  if (encoded === null) return null;
  const pending = normalizeWorkoutPendingSave(JSON.parse(encoded) as unknown);
  if (!pending) throw new Error('The finished workout recovery record could not be read.');
  return pending;
}

/** Null means absence only; read/parse/validation errors intentionally reject. */
export async function getWorkoutPendingSave(): Promise<WorkoutPendingSave | null> {
  const db = await getDatabase();
  return readWorkoutPendingSave(db);
}

/** The start boundary always inspects durable state before loading a template. */
export async function prepareWorkoutSessionStart(
  routineId: string,
): Promise<
  | { status: 'pending'; pending: WorkoutPendingSave }
  | { status: 'draft'; draft: WorkoutSessionDraft }
  | { status: 'ready'; routine: RoutineWithExercises }
  | { status: 'unavailable' }
> {
  const pending = await getWorkoutPendingSave();
  if (pending) return { status: 'pending', pending };
  const draft = await getWorkoutSessionDraft();
  if (draft) return { status: 'draft', draft };
  const routine = await getRoutineWithExercises(routineId);
  return routine && routine.exercises.length > 0
    ? { status: 'ready', routine }
    : { status: 'unavailable' };
}

/** Persist one session idempotently; never replace another unsaved session. */
export async function saveWorkoutPendingSave(
  state: Omit<WorkoutPendingSave, 'updatedAt'>,
): Promise<void> {
  const normalized = normalizeWorkoutPendingSave({ ...state, updatedAt: nowIso() });
  if (!normalized) throw new Error('Invalid finished workout recovery state.');
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (transactionDb) => {
    const existing = await readWorkoutPendingSave(transactionDb);
    if (
      existing &&
      (existing.routineId !== normalized.routineId ||
        existing.startedAtIso !== normalized.startedAtIso)
    ) {
      throw new Error('Save or discard the existing finished workout before starting another.');
    }
    await setAppMetaJson(transactionDb, appMetaKeys.workoutPendingSave, normalized);
  });
}

/**
 * Clear the pending-save state. Only a committed log or an explicit user
 * discard may call this — never the mere act of reaching the summary.
 */
export async function clearWorkoutPendingSave(
  expected?: Pick<WorkoutPendingSave, 'routineId' | 'startedAtIso'>,
): Promise<void> {
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (transactionDb) => {
    if (expected) {
      const current = await readWorkoutPendingSave(transactionDb);
      if (
        !current ||
        current.routineId !== expected.routineId ||
        current.startedAtIso !== expected.startedAtIso
      )
        return;
    }
    await deleteAppMetaKey(transactionDb, appMetaKeys.workoutPendingSave);
    if (expected) {
      const draft = await readWorkoutSessionDraft(transactionDb);
      if (draft?.routineId === expected.routineId && draft.startedAtIso === expected.startedAtIso) {
        await deleteAppMetaKey(transactionDb, appMetaKeys.workoutActiveSessionDraft);
      }
    }
  });
}

function normalizeWorkoutPendingSave(value: unknown): WorkoutPendingSave | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.routineId !== 'string' || candidate.routineId.length === 0) return null;
  if (typeof candidate.startedAtIso !== 'string') return null;
  if (Number.isNaN(new Date(candidate.startedAtIso).getTime())) return null;
  const elapsed = candidate.elapsedSeconds;
  if (typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed < 0) return null;
  const phaseIndex = candidate.phaseIndex;
  if (typeof phaseIndex !== 'number' || !Number.isInteger(phaseIndex) || phaseIndex < 0) {
    return null;
  }
  if (typeof candidate.enteredSets !== 'object' || candidate.enteredSets === null) return null;
  const enteredSets = normalizeEnteredSetMap(candidate.enteredSets) ?? {};
  const dispositions = normalizeDispositionMap(candidate.dispositions) ?? {};
  // Older payloads may lack identity. Preserve their values and block unsafe
  // remapping in the consumer rather than silently treating the slot as empty.
  const exerciseNames = (
    Array.isArray(candidate.exerciseNames) ? candidate.exerciseNames : []
  ).filter((name): name is string => typeof name === 'string' && name.length > 0);
  const routineSnapshot = normalizePendingRoutineSnapshot(candidate.routineSnapshot);
  if (candidate.routineSnapshot !== undefined && !routineSnapshot) return null;
  if (routineSnapshot && routineSnapshot.id !== candidate.routineId) return null;
  return {
    routineId: candidate.routineId,
    startedAtIso: candidate.startedAtIso,
    ...(typeof candidate.endedAtIso === 'string' &&
    Number.isFinite(Date.parse(candidate.endedAtIso))
      ? { endedAtIso: candidate.endedAtIso }
      : {}),
    phaseIndex,
    exerciseNames,
    ...(routineSnapshot ? { routineSnapshot } : {}),
    ...(typeof candidate.notes === 'string' ? { notes: candidate.notes } : {}),
    ...(candidate.effortScale === 'off' ||
    candidate.effortScale === 'rir' ||
    candidate.effortScale === 'rpe'
      ? { effortScale: candidate.effortScale }
      : {}),
    ...(candidate.weightUnit === 'kg' || candidate.weightUnit === 'lb'
      ? { weightUnit: candidate.weightUnit }
      : {}),
    routineName:
      typeof candidate.routineName === 'string' && candidate.routineName.length > 0
        ? candidate.routineName
        : 'Workout',
    elapsedSeconds: Math.round(elapsed),
    enteredSets,
    dispositions,
    ...(normalizeAddedSetMap(candidate.addedSets)
      ? { addedSets: normalizeAddedSetMap(candidate.addedSets) }
      : {}),
    ...(typeof candidate.lastError === 'string' && candidate.lastError.length > 0
      ? { lastError: candidate.lastError }
      : {}),
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : nowIso(),
  };
}

function normalizePendingRoutineSnapshot(value: unknown): RoutineWithExercises | null {
  if (typeof value !== 'object' || value === null) return null;
  const routine = value as RoutineWithExercises;
  if (typeof routine.id !== 'string' || typeof routine.name !== 'string') return null;
  if (!Array.isArray(routine.exercises) || routine.exercises.length === 0) return null;
  for (const exercise of routine.exercises) {
    if (
      !exercise ||
      typeof exercise.id !== 'string' ||
      exercise.routine_id !== routine.id ||
      typeof exercise.name !== 'string' ||
      !Array.isArray(exercise.sets)
    )
      return null;
    if (
      exercise.modality !== undefined &&
      !['weighted_strength', 'bodyweight', 'timed', 'cardio'].includes(exercise.modality)
    )
      return null;
    for (const set of exercise.sets) {
      if (!set || typeof set.id !== 'string' || set.exercise_id !== exercise.id) return null;
      if (!Number.isInteger(set.set_number) || set.set_number < 1) return null;
      if (!Number.isFinite(set.active_seconds) || set.active_seconds < 0) return null;
      if (!Number.isFinite(set.rest_seconds) || set.rest_seconds < 0) return null;
      for (const key of [
        'target_reps_min',
        'target_reps_max',
        'target_load',
        'target_duration_seconds',
        'target_distance',
        'target_pace',
      ] as const) {
        if (set[key] != null && !Number.isFinite(set[key])) return null;
      }
    }
  }
  return JSON.parse(JSON.stringify(routine)) as RoutineWithExercises;
}

/**
 * Most recent completed_at per routine id — the "Last performed" context on
 * routine cards. Unbounded across history, unlike the 364-day landing queries.
 */
export async function getLastPerformedByRoutine(): Promise<Map<string, string>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ routine_id: string; last_at: string }>(
    'SELECT routine_id, MAX(completed_at) AS last_at FROM workout_logs GROUP BY routine_id',
  );
  return new Map(rows.map((row) => [row.routine_id, row.last_at]));
}

export type RoutineCounts = { routineId: string; exerciseCount: number; setCount: number };

/**
 * Prescribed exercise and set counts per routine for quick-start rows. Reads
 * only the routine structure; no session or log semantics involved.
 */
export async function listRoutineCounts(): Promise<RoutineCounts[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    routine_id: string;
    exercise_count: number;
    set_count: number;
  }>(
    `SELECT r.id AS routine_id,
       (SELECT COUNT(*) FROM routine_exercises e
          WHERE e.routine_id = r.id AND e.deleted_at IS NULL) AS exercise_count,
       (SELECT COUNT(*) FROM routine_exercise_sets s
          JOIN routine_exercises e2 ON e2.id = s.exercise_id
          WHERE e2.routine_id = r.id AND e2.deleted_at IS NULL
            AND s.deleted_at IS NULL) AS set_count
      FROM workout_routines r
      WHERE r.deleted_at IS NULL`,
  );
  return rows.map((row) => ({
    routineId: row.routine_id,
    exerciseCount: Number(row.exercise_count ?? 0),
    setCount: Number(row.set_count ?? 0),
  }));
}

// ---------------------------------------------------------------------------
// Default rest preference (recoverable Settings V3 source: app_meta
// `workout_rest_seconds`). Lives in the data layer because it touches SQLite;
// restTimerPreferences.ts re-exports these to keep consumer imports stable.
// ---------------------------------------------------------------------------

export async function loadRestSecondsDefault(): Promise<number> {
  try {
    const db = await getDatabase();
    const stored = await getAppMetaJsonOrDefault<number | null>(
      db,
      appMetaKeys.workoutRestSeconds,
      null,
      normalizeStoredRestSeconds,
    );
    if (stored !== null) return stored;

    // One-time legacy import: carry the pre-app_meta preference over, then
    // remove the AsyncStorage key so a later app_meta loss cannot resurrect
    // a stale value (the import stays idempotent either way).
    const legacy = await readLegacyStoredRestSeconds();
    const value = legacy ?? DEFAULT_REST_SECONDS;
    try {
      await setAppMetaJson(db, appMetaKeys.workoutRestSeconds, value);
    } catch {
      // Seeding app_meta is best-effort; the loaded value still applies.
    }
    if (legacy !== null) {
      try {
        await AsyncStorage.removeItem(LEGACY_REST_SECONDS_STORAGE_KEY);
      } catch {
        // Removal is best-effort; app_meta now wins on every future load.
      }
    }
    return value;
  } catch {
    // Database unavailable: fall back to the legacy value or default.
    const legacy = await readLegacyStoredRestSeconds();
    return legacy ?? DEFAULT_REST_SECONDS;
  }
}

export async function saveRestSecondsDefault(seconds: number): Promise<boolean> {
  try {
    const db = await getDatabase();
    const result = await runRecoverableSettingsMutation({
      db,
      mutate: (transactionDb) =>
        setAppMetaJson(transactionDb, appMetaKeys.workoutRestSeconds, clampRestSeconds(seconds)),
    });
    if (!result.backupEnqueued) {
      console.warn('[backup] rest default saved locally; settings intent not recorded');
    }
    return true;
  } catch (error) {
    // The local write itself failed. Preference persistence stays non-fatal
    // for the session, but the failure is logged and the caller receives false
    // so the UI can offer a retriable message.
    console.warn('[backup] rest-default write failed', error);
    return false;
  }
}

export async function applyRemoteCustomExercises(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: CustomExercise[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO custom_exercises
       (id, name, description, aliases, instructions, primary_area, secondary_areas, equipment,
        modality, unilateral, supports_external_load, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.name,
        row.description,
        row.aliases ?? '[]',
        row.instructions ?? null,
        row.primary_area,
        row.secondary_areas,
        row.equipment,
        row.modality,
        row.unilateral,
        row.supports_external_load ?? (row.modality === 'weighted_strength' ? 1 : 0),
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteWorkoutWeeklyPlan(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutWeeklyPlanEntry[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_weekly_plan
       (id, weekday, routine_id, plan_kind, note, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.weekday,
        row.routine_id,
        row.plan_kind,
        row.note,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteWorkoutScheduleOverrides(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: WorkoutScheduleOverride[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO workout_schedule_overrides
       (id, date_key, override_kind, routine_id, moved_from_date_key, note,
        created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.date_key,
        row.override_kind,
        row.routine_id,
        row.moved_from_date_key,
        row.note,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

export async function applyRemoteBodyWeightEntries(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: BodyWeightEntry[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO body_weight_entries
       (id, measured_on, measured_at, weight, unit, note, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.measured_on,
        row.measured_at,
        row.weight,
        row.unit,
        row.note,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Gym V2 identity, planning, body weight, and preference data.
// ---------------------------------------------------------------------------

export type CustomExerciseInput = {
  name: string;
  description?: string | null;
  aliases?: string[];
  instructions?: string | null;
  primaryArea: string;
  secondaryAreas?: string[];
  equipment?: string | null;
  modality: WorkoutModality;
  unilateral?: boolean;
  supportsExternalLoad?: boolean;
};

function normalizeAliases(values: readonly string[] | undefined): string {
  return JSON.stringify(
    [...new Set((values ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean))].slice(
      0,
      12,
    ),
  );
}

function normalizeSecondaryAreas(values: readonly string[] | undefined): string {
  return JSON.stringify(
    [...new Set((values ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean))].slice(
      0,
      8,
    ),
  );
}

export type WorkoutPerformanceRow = {
  logId: string;
  completedAt: string;
  exerciseName: string;
  catalogExerciseId: string | null;
  modality: WorkoutModality | null;
  setNumber: number;
  weight: number | null;
  weightUnit: WorkoutWeightUnit | null;
  reps: number | null;
  completed: 0 | 1;
  durationSeconds: number | null;
  distance: number | null;
  pace: number | null;
  effortValue: number | null;
  effortScale: Exclude<WorkoutEffortScale, 'off'> | null;
};

/**
 * Bounded performance read model for Progress and exercise history. It keeps
 * analytics off the routine configuration path and includes skipped/unknown
 * sets so the UI can explain why a progression recommendation held.
 */
export async function listWorkoutPerformanceRows(limit = 5_000): Promise<WorkoutPerformanceRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<WorkoutPerformanceRow>(
    `SELECT l.id AS logId,
            l.completed_at AS completedAt,
            e.exercise_name AS exerciseName,
            e.catalog_exercise_id AS catalogExerciseId,
            CASE WHEN e.catalog_exercise_id IS NULL THEN NULL ELSE e.modality END AS modality,
            s.set_number AS setNumber,
            s.weight AS weight,
            s.weight_unit AS weightUnit,
            s.reps AS reps,
            s.completed AS completed,
            s.duration_seconds AS durationSeconds,
            s.distance AS distance,
            s.pace AS pace,
            s.effort_value AS effortValue,
            s.effort_scale AS effortScale
     FROM workout_session_sets s
     INNER JOIN workout_session_exercises e ON e.id = s.session_exercise_id
     INNER JOIN workout_logs l ON l.id = e.log_id
     ORDER BY l.completed_at DESC, s.created_at DESC, s.id DESC
     LIMIT ?`,
    [Math.max(1, Math.min(20_000, Math.floor(limit)))],
  );
}

function assertWorkoutModality(modality: string): asserts modality is WorkoutModality {
  if (!['weighted_strength', 'bodyweight', 'timed', 'cardio'].includes(modality)) {
    throw new Error('Unsupported workout exercise modality.');
  }
}

function assertWorkoutWeightUnit(unit: string): asserts unit is WorkoutWeightUnit {
  if (unit !== 'kg' && unit !== 'lb') throw new Error('Unsupported body-weight unit.');
}

export async function listCustomExercises(includeArchived = false): Promise<CustomExercise[]> {
  const db = await getDatabase();
  return db.getAllAsync<CustomExercise>(
    `SELECT * FROM custom_exercises ${includeArchived ? '' : 'WHERE deleted_at IS NULL'}
     ORDER BY name COLLATE NOCASE ASC, created_at ASC`,
  );
}

export async function createCustomExercise(input: CustomExerciseInput): Promise<string> {
  // Same 100-char exercise-name contract as routine exercises (the empty
  // message is identical to the previous hand-rolled check).
  assertExerciseWrite({ name: input.name });
  const name = input.name.trim();
  const primaryArea = input.primaryArea.trim().toLowerCase();
  if (!primaryArea) throw new Error('Primary body area is required.');
  assertWorkoutModality(input.modality);
  const db = await getDatabase();
  const id = createId('cex');
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      await transactionDb.runAsync(
        `INSERT INTO custom_exercises
         (id, name, description, aliases, instructions, primary_area, secondary_areas, equipment,
          modality, unilateral, supports_external_load, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          name,
          input.description?.trim() || null,
          normalizeAliases(input.aliases),
          input.instructions?.trim() || null,
          primaryArea,
          normalizeSecondaryAreas(input.secondaryAreas),
          input.equipment?.trim() || null,
          input.modality,
          input.unilateral ? 1 : 0,
          input.supportsExternalLoad === undefined
            ? input.modality === 'weighted_strength'
              ? 1
              : 0
            : input.supportsExternalLoad
              ? 1
              : 0,
          now,
          now,
        ],
      );
      enqueue({ entity: 'custom_exercises', id, updatedAt: now, operation: 'create' });
      return { changed: true, value: undefined };
    },
  });
  return id;
}

export async function updateCustomExercise(
  id: string,
  updates: Partial<CustomExerciseInput>,
): Promise<void> {
  // An explicitly passed name must satisfy the same contract as create.
  if (updates.name !== undefined) assertExerciseWrite({ name: updates.name });
  if (updates.modality) assertWorkoutModality(updates.modality);
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      // Read the current row inside the same serialized mutation transaction:
      // concurrent edits to different fields must not let a slower stale
      // snapshot overwrite a newer sibling field (the same rule updateExercise
      // and updateSet already enforce).
      const current = await transactionDb.getFirstAsync<CustomExercise>(
        'SELECT * FROM custom_exercises WHERE id = ? AND deleted_at IS NULL',
        [id],
      );
      if (!current) return { changed: false, value: undefined };
      const nextName = updates.name?.trim() || current.name;
      const nextArea = updates.primaryArea?.trim().toLowerCase() || current.primary_area;
      const nextSecondary = updates.secondaryAreas
        ? normalizeSecondaryAreas(updates.secondaryAreas)
        : current.secondary_areas;
      const nextAliases = updates.aliases
        ? normalizeAliases(updates.aliases)
        : (current.aliases ?? '[]');
      const nextInstructions =
        updates.instructions === undefined
          ? (current.instructions ?? null)
          : updates.instructions?.trim() || null;
      const nextSupportsExternalLoad =
        updates.supportsExternalLoad === undefined
          ? (current.supports_external_load ?? (current.modality === 'weighted_strength' ? 1 : 0))
          : updates.supportsExternalLoad
            ? 1
            : 0;
      const result = await transactionDb.runAsync(
        `UPDATE custom_exercises
         SET name = ?, description = ?, aliases = ?, instructions = ?, primary_area = ?,
             secondary_areas = ?, equipment = ?, modality = ?, unilateral = ?,
             supports_external_load = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [
          nextName,
          updates.description === undefined
            ? current.description
            : updates.description?.trim() || null,
          nextAliases,
          nextInstructions,
          nextArea,
          nextSecondary,
          updates.equipment === undefined ? current.equipment : updates.equipment?.trim() || null,
          updates.modality ?? current.modality,
          updates.unilateral === undefined ? current.unilateral : updates.unilateral ? 1 : 0,
          nextSupportsExternalLoad,
          now,
          id,
        ],
      );
      if (result.changes !== 1) return { changed: false, value: undefined };
      enqueue({ entity: 'custom_exercises', id, updatedAt: now, operation: 'update' });
      return { changed: true, value: undefined };
    },
  });
}

export async function archiveCustomExercise(id: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        `UPDATE custom_exercises SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [now, now, id],
      );
      if (result.changes !== 1) return { changed: false, value: undefined };
      enqueue({ entity: 'custom_exercises', id, updatedAt: now, operation: 'delete' });
      return { changed: true, value: undefined };
    },
  });
}

export async function restoreCustomExercise(id: string): Promise<boolean> {
  const db = await getDatabase();
  const now = nowIso();
  const { changed } = await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        `UPDATE custom_exercises SET deleted_at = NULL, updated_at = ?
         WHERE id = ? AND deleted_at IS NOT NULL`,
        [now, id],
      );
      if (result.changes !== 1) return { changed: false, value: false };
      enqueue({ entity: 'custom_exercises', id, updatedAt: now, operation: 'update' });
      return { changed: true, value: true };
    },
  });
  return changed;
}

export type RoutineExerciseUpdate = Partial<{
  name: string;
  catalogExerciseId: string | null;
  modality: WorkoutModality;
  unilateral: boolean;
  supportsExternalLoad: boolean;
  notes: string | null;
  supersetGroup: string | null;
  progressionMode: WorkoutProgressionMode;
  progressionIncrement: number | null;
  progressionMinReps: number | null;
  progressionMaxReps: number | null;
}>;

export async function updateExercise(id: string, updates: RoutineExerciseUpdate): Promise<void> {
  // An explicitly passed name must satisfy the write contract (reject,
  // never silently keep the old row like the pre-assert fallback did).
  if (updates.name !== undefined) assertExerciseWrite({ name: updates.name });
  const db = await getDatabase();
  if (updates.modality) assertWorkoutModality(updates.modality);
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      // Read the current row inside the same serialized mutation transaction.
      // Builder fields can update concurrently while a user types; reading
      // outside the transaction lets a slower stale write overwrite a newer
      // progression mode/prescription field.
      const current = await transactionDb.getFirstAsync<RoutineExercise>(
        `SELECT * FROM routine_exercises WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      if (!current) return { changed: false, value: undefined };
      // Validate the COMPLETE resulting prescription, using the row read inside
      // this serialized transaction for the endpoints the caller omitted: the
      // editor commits min and max from two independent fields, and a stale
      // outside read would let a partial edit land a reversed range.
      assertExerciseProgressionWrite(updates, {
        min: current.progression_min_reps ?? null,
        max: current.progression_max_reps ?? null,
      });
      const result = await transactionDb.runAsync(
        `UPDATE routine_exercises
         SET name = ?, catalog_exercise_id = ?, modality = ?, unilateral = ?,
             supports_external_load = ?, notes = ?, superset_group = ?,
             progression_mode = ?, progression_increment = ?, progression_min_reps = ?,
             progression_max_reps = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [
          updates.name?.trim() || current.name,
          updates.catalogExerciseId === undefined
            ? (current.catalog_exercise_id ?? null)
            : updates.catalogExerciseId,
          updates.modality ?? current.modality ?? 'timed',
          updates.unilateral === undefined ? (current.unilateral ?? 0) : updates.unilateral ? 1 : 0,
          updates.supportsExternalLoad === undefined
            ? (current.supports_external_load ??
              (current.catalog_exercise_id ? current.modality === 'weighted_strength' : 1))
            : updates.supportsExternalLoad
              ? 1
              : 0,
          updates.notes === undefined ? (current.notes ?? null) : updates.notes?.trim() || null,
          updates.supersetGroup === undefined
            ? (current.superset_group ?? null)
            : updates.supersetGroup?.trim() || null,
          updates.progressionMode ?? current.progression_mode ?? 'none',
          updates.progressionIncrement === undefined
            ? (current.progression_increment ?? null)
            : updates.progressionIncrement,
          updates.progressionMinReps === undefined
            ? (current.progression_min_reps ?? null)
            : updates.progressionMinReps,
          updates.progressionMaxReps === undefined
            ? (current.progression_max_reps ?? null)
            : updates.progressionMaxReps,
          now,
          id,
        ],
      );
      if (result.changes !== 1) return { changed: false, value: undefined };
      if (!(await touchWorkoutRoutine(transactionDb, current.routine_id, now))) {
        throw new Error('Routine was deleted while updating the exercise.');
      }
      enqueue({ entity: 'routine_exercises', id, updatedAt: now, operation: 'update' });
      enqueue({
        entity: 'workout_routines',
        id: current.routine_id,
        updatedAt: now,
        operation: 'update',
      });
      return { changed: true, value: undefined };
    },
  });
}

export type RoutineSetUpdate = Partial<{
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetLoad: number | null;
  targetDurationSeconds: number | null;
  targetDistance: number | null;
  targetPace: number | null;
}>;

export async function updateSetPrescription(id: string, updates: RoutineSetUpdate): Promise<void> {
  await updateSet(id, updates);
}

export async function listWeeklyPlan(): Promise<WorkoutWeeklyPlanEntry[]> {
  const db = await getDatabase();
  return db.getAllAsync<WorkoutWeeklyPlanEntry>(
    `SELECT * FROM workout_weekly_plan WHERE deleted_at IS NULL ORDER BY weekday ASC`,
  );
}

export async function upsertWeeklyPlanEntry(input: {
  weekday: number;
  routineId?: string | null;
  planKind: WorkoutPlanKind;
  note?: string | null;
}): Promise<void> {
  if (!Number.isInteger(input.weekday) || input.weekday < 1 || input.weekday > 7) {
    throw new Error('Weekday must be between Monday (1) and Sunday (7).');
  }
  if (input.planKind === 'workout' && !input.routineId) {
    throw new Error('A workout day needs a routine.');
  }
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      if (input.routineId) {
        const routine = await transactionDb.getFirstAsync<{ id: string }>(
          'SELECT id FROM workout_routines WHERE id = ? AND deleted_at IS NULL',
          [input.routineId],
        );
        if (!routine) throw new Error('Routine not found.');
      }
      const selectedRoutineId = input.planKind === 'workout' ? (input.routineId ?? null) : null;
      const existing = await transactionDb.getFirstAsync<{ id: string }>(
        `SELECT id FROM workout_weekly_plan WHERE weekday = ? AND deleted_at IS NULL`,
        [input.weekday],
      );
      if (existing) {
        await transactionDb.runAsync(
          `UPDATE workout_weekly_plan SET routine_id = ?, plan_kind = ?, note = ?, updated_at = ?
           WHERE id = ? AND deleted_at IS NULL`,
          [selectedRoutineId, input.planKind, input.note ?? null, now, existing.id],
        );
        enqueue({
          entity: 'workout_weekly_plan',
          id: existing.id,
          updatedAt: now,
          operation: 'update',
        });
      } else {
        const id = createId('wplan');
        await transactionDb.runAsync(
          `INSERT INTO workout_weekly_plan
           (id, weekday, routine_id, plan_kind, note, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
          [id, input.weekday, selectedRoutineId, input.planKind, input.note ?? null, now, now],
        );
        enqueue({ entity: 'workout_weekly_plan', id, updatedAt: now, operation: 'create' });
      }
      return { changed: true, value: undefined };
    },
  });
  requestWorkoutReminderReconciliation();
}

type ScheduleOverrideInput = {
  dateKey: string;
  overrideKind: WorkoutPlanKind;
  routineId?: string | null;
  movedFromDateKey?: string | null;
  note?: string | null;
};

async function applyScheduleOverride(
  transactionDb: Parameters<Parameters<typeof runBackupMutation>[0]['mutate']>[0],
  enqueue: (record: SyncRecord) => void,
  input: ScheduleOverrideInput,
  now: string,
): Promise<void> {
  if (input.routineId) {
    const routine = await transactionDb.getFirstAsync<{ id: string }>(
      'SELECT id FROM workout_routines WHERE id = ? AND deleted_at IS NULL',
      [input.routineId],
    );
    if (!routine) throw new Error('Routine not found.');
  }
  const existing = await transactionDb.getFirstAsync<{ id: string }>(
    'SELECT id FROM workout_schedule_overrides WHERE date_key = ? AND deleted_at IS NULL',
    [input.dateKey],
  );
  const selectedRoutineId = input.overrideKind === 'workout' ? (input.routineId ?? null) : null;
  const values: (string | null)[] = [
    selectedRoutineId,
    input.overrideKind,
    input.movedFromDateKey ?? null,
    input.note ?? null,
    now,
  ];
  if (existing) {
    await transactionDb.runAsync(
      `UPDATE workout_schedule_overrides
       SET routine_id = ?, override_kind = ?, moved_from_date_key = ?, note = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [...values, existing.id],
    );
    enqueue({
      entity: 'workout_schedule_overrides',
      id: existing.id,
      updatedAt: now,
      operation: 'update',
    });
  } else {
    const id = createId('wover');
    await transactionDb.runAsync(
      `INSERT INTO workout_schedule_overrides
       (id, date_key, override_kind, routine_id, moved_from_date_key, note, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        id,
        input.dateKey,
        input.overrideKind,
        selectedRoutineId,
        input.movedFromDateKey ?? null,
        input.note ?? null,
        now,
        now,
      ],
    );
    enqueue({ entity: 'workout_schedule_overrides', id, updatedAt: now, operation: 'create' });
  }
}

export async function setWorkoutScheduleOverride(input: ScheduleOverrideInput): Promise<void> {
  if (!isValidDateKey(input.dateKey)) throw new Error('A valid date is required.');
  if (input.overrideKind === 'workout' && !input.routineId) {
    throw new Error('A workout override needs a routine.');
  }
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      await applyScheduleOverride(transactionDb, enqueue, input, now);
      return { changed: true, value: undefined };
    },
  });
  requestWorkoutReminderReconciliation();
}

function weekdayForDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return ((date.getDay() + 6) % 7) + 1;
}

export type ResolvedWorkoutSchedule = {
  dateKey: string;
  source: 'override' | 'weekly' | 'rest';
  planKind: WorkoutPlanKind;
  routineId: string | null;
  movedFromDateKey: string | null;
  note: string | null;
};

export async function resolveWorkoutScheduleForDate(
  dateKey: string,
): Promise<ResolvedWorkoutSchedule> {
  const db = await getDatabase();
  const override = await db.getFirstAsync<WorkoutScheduleOverride>(
    'SELECT * FROM workout_schedule_overrides WHERE date_key = ? AND deleted_at IS NULL',
    [dateKey],
  );
  if (override) {
    return {
      dateKey,
      source: 'override',
      planKind: override.override_kind,
      routineId: override.routine_id,
      movedFromDateKey: override.moved_from_date_key,
      note: override.note,
    };
  }
  const weekly = await db.getFirstAsync<WorkoutWeeklyPlanEntry>(
    'SELECT * FROM workout_weekly_plan WHERE weekday = ? AND deleted_at IS NULL',
    [weekdayForDateKey(dateKey)],
  );
  if (!weekly) {
    return {
      dateKey,
      source: 'rest',
      planKind: 'rest',
      routineId: null,
      movedFromDateKey: null,
      note: null,
    };
  }
  return {
    dateKey,
    source: 'weekly',
    planKind: weekly.plan_kind,
    routineId: weekly.routine_id,
    movedFromDateKey: null,
    note: weekly.note,
  };
}

export async function rescheduleWorkoutDate(input: {
  fromDateKey: string;
  toDateKey: string;
  routineId: string;
}): Promise<void> {
  // The same calendar validation the override API enforces: a regex alone
  // would accept impossible dates like 2026-02-30.
  if (!isValidDateKey(input.fromDateKey) || !isValidDateKey(input.toDateKey)) {
    throw new Error('A valid source and destination date are required.');
  }
  const moveSource = input.fromDateKey !== input.toDateKey;
  const db = await getDatabase();
  const now = nowIso();
  // A move is ONE unit of work: both overrides (and both sync intents) commit
  // in the same transaction. The previous two-call split committed the source
  // leg first, so a failing destination leg left the workout moved to nowhere.
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      if (moveSource) {
        await applyScheduleOverride(
          transactionDb,
          enqueue,
          {
            dateKey: input.fromDateKey,
            overrideKind: 'rest',
            movedFromDateKey: input.fromDateKey,
            note: `Moved to ${input.toDateKey}`,
          },
          now,
        );
      }
      await applyScheduleOverride(
        transactionDb,
        enqueue,
        {
          dateKey: input.toDateKey,
          overrideKind: 'workout',
          routineId: input.routineId,
          movedFromDateKey: input.fromDateKey,
          note: `Moved from ${input.fromDateKey}`,
        },
        now,
      );
      return { changed: true, value: undefined };
    },
  });
  requestWorkoutReminderReconciliation();
}

export type WorkoutPreferences = {
  effortScale: WorkoutEffortScale;
  goalWeight: { value: number; unit: WorkoutWeightUnit } | null;
  workoutReminder: { enabled: boolean; time: { hour: number; minute: number } } | null;
  /** Explicit training weight display unit (RA-WRK-01); never rewrites stored rows. */
  trainingWeightUnit?: WorkoutWeightUnit;
};

const DEFAULT_WORKOUT_PREFERENCES: WorkoutPreferences = {
  effortScale: 'off',
  goalWeight: null,
  workoutReminder: null,
  trainingWeightUnit: 'kg',
};

function normalizeWorkoutPreferences(value: unknown): WorkoutPreferences | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  const effortScale: WorkoutEffortScale =
    candidate.effortScale === 'rir' || candidate.effortScale === 'rpe'
      ? candidate.effortScale
      : 'off';
  const trainingWeightUnit: WorkoutWeightUnit = candidate.trainingWeightUnit === 'lb' ? 'lb' : 'kg';
  const rawGoal = candidate.goalWeight;
  const goal = rawGoal && typeof rawGoal === 'object' ? (rawGoal as Record<string, unknown>) : null;
  const goalUnit: WorkoutWeightUnit | null =
    goal?.unit === 'kg' ? 'kg' : goal?.unit === 'lb' ? 'lb' : null;
  const goalWeight =
    goal &&
    typeof goal.value === 'number' &&
    Number.isFinite(goal.value) &&
    goal.value > 0 &&
    goalUnit !== null
      ? { value: goal.value, unit: goalUnit }
      : null;
  const rawReminder = candidate.workoutReminder;
  const reminder =
    rawReminder && typeof rawReminder === 'object'
      ? (rawReminder as Record<string, unknown>)
      : null;
  const time =
    reminder?.time && typeof reminder.time === 'object'
      ? (reminder.time as Record<string, unknown>)
      : null;
  const workoutReminder =
    time &&
    typeof time.hour === 'number' &&
    typeof time.minute === 'number' &&
    Number.isInteger(time.hour) &&
    Number.isInteger(time.minute) &&
    time.hour >= 0 &&
    time.hour <= 23 &&
    time.minute >= 0 &&
    time.minute <= 59
      ? { enabled: reminder?.enabled === true, time: { hour: time.hour, minute: time.minute } }
      : null;
  return { effortScale, goalWeight, workoutReminder, trainingWeightUnit };
}

export type ExerciseAllTimePersonalRecords = {
  bestWeight: number | null;
  bestReps: number | null;
  bestE1rm: number | null;
  bestDurationSeconds: number | null;
  bestDistance: number | null;
  bestPace: number | null;
  totalSessions: number;
};

const LB_PER_KG = 2.2046226218;

function normalizeWeightToUnit(
  weight: number,
  sourceUnit: string | null | undefined,
  targetUnit: WorkoutWeightUnit,
): number {
  const fromUnit: WorkoutWeightUnit = sourceUnit === 'lb' ? 'lb' : 'kg';
  if (fromUnit === targetUnit) return weight;
  return targetUnit === 'lb' ? weight * LB_PER_KG : weight / LB_PER_KG;
}

/**
 * RA-WRK-04: All-time aggregate personal records for an exercise across all
 * modalities, leveraging Migration 28's `idx_workout_session_exercises_log_id`.
 * Normalizes mixed `kg`/`lb` set logs into `weightUnit` before comparing loads
 * and computing estimated 1RM.
 */
export async function getExerciseAllTimePersonalRecords(input: {
  catalogExerciseId?: string | null;
  exerciseName: string;
  weightUnit?: WorkoutWeightUnit;
}): Promise<ExerciseAllTimePersonalRecords> {
  const db = await getDatabase();
  const targetUnit: WorkoutWeightUnit = input.weightUnit === 'lb' ? 'lb' : 'kg';
  const whereClause = input.catalogExerciseId
    ? `wse.catalog_exercise_id = ?`
    : `LOWER(wse.exercise_name) = LOWER(?)`;
  const param = input.catalogExerciseId ?? input.exerciseName.trim();
  const rows = await db.getAllAsync<{
    log_id: string;
    completed: number | null;
    weight: number | null;
    weight_unit: string | null;
    reps: number | null;
    duration_seconds: number | null;
    distance: number | null;
    pace: number | null;
  }>(
    `SELECT
       wse.log_id,
       wss.completed,
       wss.weight,
       wss.weight_unit,
       wss.reps,
       wss.duration_seconds,
       wss.distance,
       wss.pace
     FROM workout_session_exercises wse
     LEFT JOIN workout_session_sets wss ON wss.session_exercise_id = wse.id
     WHERE ${whereClause}`,
    [param],
  );

  const sessions = new Set<string>();
  let bestWeight: number | null = null;
  let bestReps: number | null = null;
  let bestE1rm: number | null = null;
  let bestDurationSeconds: number | null = null;
  let bestDistance: number | null = null;
  let bestPace: number | null = null;

  for (const row of rows) {
    sessions.add(row.log_id);
    if (row.completed !== 1) continue;
    if (row.weight != null && row.weight > 0) {
      const normalized = normalizeWeightToUnit(row.weight, row.weight_unit, targetUnit);
      if (bestWeight === null || normalized > bestWeight) bestWeight = normalized;
      if (row.reps != null && row.reps > 0) {
        const e1rm = normalized * (1.0 + row.reps / 30.0);
        if (bestE1rm === null || e1rm > bestE1rm) bestE1rm = e1rm;
      }
    }
    if (row.reps != null && row.reps > 0 && (bestReps === null || row.reps > bestReps)) {
      bestReps = row.reps;
    }
    if (
      row.duration_seconds != null &&
      row.duration_seconds > 0 &&
      (bestDurationSeconds === null || row.duration_seconds > bestDurationSeconds)
    ) {
      bestDurationSeconds = row.duration_seconds;
    }
    if (
      row.distance != null &&
      row.distance > 0 &&
      (bestDistance === null || row.distance > bestDistance)
    ) {
      bestDistance = row.distance;
    }
    if (row.pace != null && row.pace > 0 && (bestPace === null || row.pace < bestPace)) {
      bestPace = row.pace;
    }
  }

  return {
    bestWeight: bestWeight !== null ? Math.round(bestWeight * 10) / 10 : null,
    bestReps,
    bestE1rm: bestE1rm !== null ? Math.round(bestE1rm * 10) / 10 : null,
    bestDurationSeconds,
    bestDistance,
    bestPace,
    totalSessions: sessions.size,
  };
}

/**
 * Post-hoc edit for a single logged workout set (M2 Task 4.4). Validates
 * values identically to `logWorkoutSession` and enqueues backup sync.
 */
export async function updateWorkoutSessionSet(input: {
  setId: string;
  exerciseName: string;
  weight?: number | null;
  reps?: number | null;
  durationSeconds?: number | null;
  distance?: number | null;
  pace?: number | null;
  completed?: boolean;
}): Promise<boolean> {
  assertValidLoggedSessionSet(
    {
      setNumber: 1,
      weight: input.weight ?? null,
      reps: input.reps ?? null,
      durationSeconds: input.durationSeconds ?? null,
      distance: input.distance ?? null,
      pace: input.pace ?? null,
      completed: input.completed ?? true,
    },
    input.exerciseName,
  );
  const db = await getDatabase();
  const now = nowIso();
  const outcome = await runBackupMutation<boolean>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        `UPDATE workout_session_sets
         SET weight = ?, reps = ?, duration_seconds = ?, distance = ?, pace = ?, completed = ?
         WHERE id = ?`,
        [
          input.weight ?? null,
          input.reps ?? null,
          input.durationSeconds ?? null,
          input.distance ?? null,
          input.pace ?? null,
          input.completed === false ? 0 : 1,
          input.setId,
        ],
      );
      if (result.changes !== 1) return { changed: false, value: false };
      enqueue({
        entity: 'workout_session_sets',
        id: input.setId,
        updatedAt: now,
        operation: 'update',
      });
      return { changed: true, value: true };
    },
  });
  return outcome.value;
}

export async function getWorkoutPreferences(): Promise<WorkoutPreferences> {
  const db = await getDatabase();
  return getAppMetaJsonOrDefault(
    db,
    appMetaKeys.workoutPreferences,
    DEFAULT_WORKOUT_PREFERENCES,
    normalizeWorkoutPreferences,
  );
}

/**
 * Unlike `getWorkoutPreferences`, this rejects when the preferences cannot be read, so
 * defaults are never saved over, or shown as, the user's choices.
 */
export async function readWorkoutPreferences(): Promise<WorkoutPreferences> {
  const db = await getDatabase();
  return readAppMetaJson(
    db,
    appMetaKeys.workoutPreferences,
    DEFAULT_WORKOUT_PREFERENCES,
    normalizeWorkoutPreferences,
  );
}

export async function readTrainingWeightUnit(): Promise<WorkoutWeightUnit> {
  return (await readWorkoutPreferences()).trainingWeightUnit ?? 'kg';
}

export async function saveWorkoutPreferences(preferences: WorkoutPreferences): Promise<void> {
  const db = await getDatabase();
  const normalized = normalizeWorkoutPreferences(preferences) ?? DEFAULT_WORKOUT_PREFERENCES;
  const result = await runRecoverableSettingsMutation({
    db,
    mutate: (transactionDb) =>
      setAppMetaJson(transactionDb, appMetaKeys.workoutPreferences, normalized),
  });
  if (!result.backupEnqueued) {
    console.warn('[backup] workout preferences saved locally; settings intent not recorded');
  }
  requestWorkoutReminderReconciliation();
}

export async function listBodyWeightEntries(limit = 90): Promise<BodyWeightEntry[]> {
  const db = await getDatabase();
  return db.getAllAsync<BodyWeightEntry>(
    `SELECT * FROM body_weight_entries WHERE deleted_at IS NULL
     ORDER BY measured_at DESC, id DESC LIMIT ?`,
    [Math.max(1, Math.min(500, Math.floor(limit)))],
  );
}

export async function addBodyWeightEntry(input: {
  weight: number;
  unit: WorkoutWeightUnit;
  measuredAt?: string;
  note?: string | null;
}): Promise<string> {
  if (!Number.isFinite(input.weight) || input.weight <= 0 || input.weight > 1_000) {
    throw new Error('Enter a body weight between 0 and 1,000.');
  }
  assertWorkoutWeightUnit(input.unit);
  const measuredAt =
    input.measuredAt && Number.isFinite(Date.parse(input.measuredAt)) ? input.measuredAt : nowIso();
  const db = await getDatabase();
  const id = createId('bw');
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      await transactionDb.runAsync(
        `INSERT INTO body_weight_entries
         (id, measured_on, measured_at, weight, unit, note, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          toDateKey(new Date(measuredAt)),
          measuredAt,
          input.weight,
          input.unit,
          input.note?.trim() || null,
          now,
          now,
        ],
      );
      enqueue({ entity: 'body_weight_entries', id, updatedAt: now, operation: 'create' });
      return { changed: true, value: undefined };
    },
  });
  return id;
}

export async function updateBodyWeightEntry(
  id: string,
  updates: Partial<{
    weight: number;
    unit: WorkoutWeightUnit;
    measuredAt: string;
    note: string | null;
  }>,
): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      // Read the current row inside the same serialized mutation transaction:
      // concurrent corrections must not let a slower stale snapshot overwrite a
      // newer sibling field (the same rule updateExercise/updateSet enforce).
      const current = await transactionDb.getFirstAsync<BodyWeightEntry>(
        'SELECT * FROM body_weight_entries WHERE id = ? AND deleted_at IS NULL',
        [id],
      );
      if (!current) return { changed: false, value: undefined };
      const measuredAt = updates.measuredAt ?? current.measured_at;
      const weight = updates.weight ?? current.weight;
      if (!Number.isFinite(weight) || weight <= 0 || weight > 1_000)
        throw new Error('Invalid body weight.');
      if (!Number.isFinite(Date.parse(measuredAt))) throw new Error('Invalid measurement time.');
      assertWorkoutWeightUnit(updates.unit ?? current.unit);
      const result = await transactionDb.runAsync(
        `UPDATE body_weight_entries
         SET measured_on = ?, measured_at = ?, weight = ?, unit = ?, note = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [
          toDateKey(new Date(measuredAt)),
          measuredAt,
          weight,
          updates.unit ?? current.unit,
          updates.note === undefined ? current.note : updates.note?.trim() || null,
          now,
          id,
        ],
      );
      if (result.changes !== 1) return { changed: false, value: undefined };
      enqueue({ entity: 'body_weight_entries', id, updatedAt: now, operation: 'update' });
      return { changed: true, value: undefined };
    },
  });
}

export async function deleteBodyWeightEntry(id: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        `UPDATE body_weight_entries SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [now, now, id],
      );
      if (result.changes !== 1) return { changed: false, value: undefined };
      enqueue({ entity: 'body_weight_entries', id, updatedAt: now, operation: 'delete' });
      return { changed: true, value: undefined };
    },
  });
}
