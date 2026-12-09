import type * as SQLite from 'expo-sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';
import type { ActionPreviewCard, ProposedActionItem } from '@/features/assistant/cardSchemas';

const asyncStorageMock = vi.hoisted(() => {
  const state = new Map<string, string>();
  return {
    state,
    getItem: async (key: string) => state.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      state.set(key, value);
    },
    removeItem: async (key: string) => {
      state.delete(key);
    },
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: asyncStorageMock.getItem,
    setItem: asyncStorageMock.setItem,
    removeItem: asyncStorageMock.removeItem,
  },
}));

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

describe('M4 Phase 4A AI Assistant execution-safety invariants (real SQLite)', () => {
  beforeEach(() => {
    asyncStorageMock.state.clear();
  });

  it('1. acquires synchronous in-memory guard BEFORE async stale validation to prevent Promise.all duplicate execution', async () => {
    const db = await freshDatabase();
    const {
      computeTargetStateHash,
      createExecutionToken,
      executeConfirmedBatch,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { addTodo, listTodos } = await import('@/features/todos/todos.data');
    resetAssistantExecutionLedgerForTest();

    const todoId = await addTodo({
      title: 'Concurrent target',
      notes: '',
      dueDate: null,
      priority: 'normal',
    });

    const editItem: ProposedActionItem = {
      itemId: 'race_item_1',
      kind: 'edit_todo',
      title: 'Rename concurrent target',
      summary: 'Rename concurrent target',
      payload: { todoId, title: 'Renamed once' },
    };
    editItem.expectedStateHash = await computeTargetStateHash(editItem);

    const createItem: ProposedActionItem = {
      itemId: 'race_item_2',
      kind: 'create_todo',
      title: 'Create concurrent task',
      summary: 'Create concurrent task',
      payload: { title: 'Created exactly once' },
    };

    const token = createExecutionToken();
    const [r1, r2, r3] = await Promise.all([
      executeConfirmedBatch({ executionToken: token, items: [editItem, createItem] }),
      executeConfirmedBatch({ executionToken: token, items: [editItem, createItem] }),
      executeConfirmedBatch({ executionToken: token, items: [editItem, createItem] }),
    ]);

    const results = [r1, r2, r3];
    const completed = results.filter((r) => r.status === 'completed');
    const duplicates = results.filter((r) => r.status === 'already_executed');
    expect(completed).toHaveLength(1);
    expect(duplicates).toHaveLength(2);
    for (const dup of duplicates) {
      expect(dup.outcomes?.every((o) => o.detailedStatus === 'skipped_duplicate')).toBe(true);
    }

    const todos = await listTodos();
    expect(todos.filter((t) => t.title === 'Created exactly once')).toHaveLength(1);
    expect(todos.find((t) => t.id === todoId)?.title).toBe('Renamed once');

    await db.closeAsync();
  });

  it('2. checkpoints multi-step routine & habit progress durably so mid-action failure + reload retry creates zero duplicates', async () => {
    const db = await freshDatabase();
    const {
      createExecutionToken,
      executeConfirmedBatch,
      getDurableExecutionLedgerEntry,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { listExercises, listRoutines, listSets } =
      await import('@/features/workout/workout.data');
    const { addHabit, getHabitCountByDate, incrementHabit } =
      await import('@/features/habits/habits.data');
    const { appMetaKeys, getAppMetaJson, setAppMetaJson } = await import('@/core/db/appMeta');
    const { toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    // A) create_workout_routine fails on exercise #2 (name exceeds 120-char validation limit)
    const routineToken = createExecutionToken();
    const overlongName = 'X'.repeat(140);
    const routineItem: ProposedActionItem = {
      itemId: 'multi_routine_1',
      kind: 'create_workout_routine',
      title: 'Create Upper Body',
      summary: 'Upper Body routine',
      payload: {
        name: 'Upper Body Split',
        refKey: 'upper_ref',
        exercises: [
          { name: 'Incline Press', sets: 3, reps: 8 },
          { name: overlongName, sets: 2, reps: 12 },
        ],
      },
    };

    const firstAttempt = await executeConfirmedBatch({
      executionToken: routineToken,
      items: [routineItem],
    });
    expect(firstAttempt.status).toBe('failed');
    if (firstAttempt.status !== 'failed') return;
    expect(firstAttempt.outcomes[0]?.detailedStatus).toBe('failed');

    // Routine + exercise #1 + its 3 sets were created and checkpointed in itemProgress
    const routinesAfterFail = await listRoutines();
    expect(routinesAfterFail.filter((r) => r.name === 'Upper Body Split')).toHaveLength(1);
    const createdRoutineId = routinesAfterFail[0].id;
    const exercisesAfterFail = await listExercises(createdRoutineId);
    expect(exercisesAfterFail).toHaveLength(1);
    expect(exercisesAfterFail[0].name).toBe('Incline Press');
    expect(await listSets(exercisesAfterFail[0].id)).toHaveLength(3);

    const ledgerAfterFail = await getDurableExecutionLedgerEntry(routineToken);
    expect(ledgerAfterFail?.status).toBe('failed');
    expect(ledgerAfterFail?.createdRefs.upper_ref).toBe(createdRoutineId);
    expect(ledgerAfterFail?.itemProgress.multi_routine_1).toMatchObject({
      kind: 'create_workout_routine',
      routineId: createdRoutineId,
    });

    // Simulate page reload
    resetAssistantExecutionLedgerForTest();

    // Fix exercise #2 and retry
    (routineItem.payload.exercises as { name: string; sets: number; reps: number }[])[1].name =
      'Cable Row';
    const retryRes = await executeConfirmedBatch({
      executionToken: routineToken,
      items: [routineItem],
      isRetryOfPartialFailure: true,
    });
    expect(retryRes.status).toBe('completed');

    // Zero duplicate routines, exercises, or sets!
    const finalRoutines = await listRoutines();
    expect(finalRoutines.filter((r) => r.name === 'Upper Body Split')).toHaveLength(1);
    const finalExercises = await listExercises(createdRoutineId);
    expect(finalExercises.map((e) => e.name)).toEqual(['Incline Press', 'Cable Row']);
    expect(await listSets(finalExercises[0].id)).toHaveLength(3);
    expect(await listSets(finalExercises[1].id)).toHaveLength(2);

    // B) add_workout_exercises mid-action failure + reload retry creates zero duplicates
    const addExToken = createExecutionToken();
    const addExItem: ProposedActionItem = {
      itemId: 'multi_add_ex_1',
      kind: 'add_workout_exercises',
      title: 'Add accessory exercises',
      summary: 'Add 2 exercises',
      payload: {
        routineId: createdRoutineId,
        exercises: [
          { name: 'Lateral Raise', sets: 2, reps: 15 },
          { name: overlongName, sets: 2, reps: 15 },
        ],
      },
    };
    const addExFail = await executeConfirmedBatch({
      executionToken: addExToken,
      items: [addExItem],
    });
    expect(addExFail.status).toBe('failed');
    resetAssistantExecutionLedgerForTest();
    (addExItem.payload.exercises as { name: string; sets: number; reps: number }[])[1].name =
      'Face Pull';
    const addExRetry = await executeConfirmedBatch({
      executionToken: addExToken,
      items: [addExItem],
      isRetryOfPartialFailure: true,
    });
    expect(addExRetry.status).toBe('completed');
    const allExercises = await listExercises(createdRoutineId);
    expect(allExercises.map((e) => e.name)).toEqual([
      'Incline Press',
      'Cable Row',
      'Lateral Raise',
      'Face Pull',
    ]);
    expect(await listSets(allExercises[2].id)).toHaveLength(2);
    expect(await listSets(allExercises[3].id)).toHaveLength(2);

    // C) log_habit_progress resumes from durable appliedDelta without duplicating prior increments
    const today = toDateKey();
    const habitId = await addHabit('Drink Water', 8, 'anytime');
    await incrementHabit(habitId, today); // 1 increment applied before simulated mid-action crash
    const habitToken = createExecutionToken();
    const sqlDb = db as unknown as SQLite.SQLiteDatabase;
    const existingStore = (await getAppMetaJson<{ version: 1; entries: Record<string, unknown> }>(
      sqlDb,
      appMetaKeys.assistantExecutionLedger,
    )) ?? { version: 1, entries: {} };
    existingStore.entries[habitToken] = {
      token: habitToken,
      status: 'in_flight',
      completedItemIds: [],
      createdRefs: {},
      itemProgress: {
        habit_step_1: {
          kind: 'log_habit_progress',
          habitId,
          dateKey: today,
          appliedDelta: 1,
        },
      },
      undoPayloads: {},
      updatedAt: new Date().toISOString(),
    };
    await setAppMetaJson(sqlDb, appMetaKeys.assistantExecutionLedger, existingStore);
    resetAssistantExecutionLedgerForTest();

    const habitResume = await executeConfirmedBatch({
      executionToken: habitToken,
      items: [
        {
          itemId: 'habit_step_1',
          kind: 'log_habit_progress',
          title: 'Log +3 Water',
          summary: 'Add 3 glasses',
          payload: { habitId, habitName: 'Drink Water', delta: 3, dateKey: today },
        },
      ],
    });
    expect(habitResume.status).toBe('completed');
    if (habitResume.status === 'completed') {
      expect(habitResume.resumedFromInterrupted).toBe(true);
    }
    // 1 pre-crash + 2 resumed = 3 total (never 4!)
    expect(await getHabitCountByDate(habitId, today)).toBe(3);

    await db.closeAsync();
  });

  it('3. preserves dependent createdRefs across partial failure and simulated page reload', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { listExercises, listRoutines, listSets } =
      await import('@/features/workout/workout.data');
    resetAssistantExecutionLedgerForTest();

    const token = createExecutionToken();
    const items: ProposedActionItem[] = [
      {
        itemId: 'dep_1',
        kind: 'create_workout_routine',
        title: 'Create Leg Day',
        summary: 'Create Leg Day routine',
        payload: {
          name: 'Leg Day',
          refKey: 'ref_leg_day',
          exercises: [],
        },
      },
      {
        itemId: 'dep_2',
        kind: 'add_workout_exercises',
        title: 'Add squats to Leg Day',
        summary: 'Add exercises via refKey',
        payload: {
          routineId: 'ref_leg_day',
          exercises: [], // triggers failure on attempt 1
        },
      },
    ];

    const first = await executeConfirmedBatch({ executionToken: token, items });
    expect(first.status).toBe('partial_failure');
    expect((await listRoutines()).filter((r) => r.name === 'Leg Day')).toHaveLength(1);

    // Wipe in-memory state to simulate full reload
    resetAssistantExecutionLedgerForTest();

    // Fix dependent item and retry
    items[1].payload.exercises = [{ name: 'Back Squat', sets: 3, reps: 5 }];
    const retried = await executeConfirmedBatch({
      executionToken: token,
      items,
      isRetryOfPartialFailure: true,
    });
    expect(retried.status).toBe('completed');
    if (retried.status === 'completed') {
      expect(retried.outcomes.find((o) => o.itemId === 'dep_1')?.detailedStatus).toBe(
        'resumed_already_done',
      );
      expect(retried.outcomes.find((o) => o.itemId === 'dep_2')?.detailedStatus).toBe('succeeded');
    }

    const routines = await listRoutines();
    expect(routines.filter((r) => r.name === 'Leg Day')).toHaveLength(1);
    const legRoutineId = routines.find((r) => r.name === 'Leg Day')!.id;
    const exercises = await listExercises(legRoutineId);
    expect(exercises.map((e) => e.name)).toEqual(['Back Squat']);
    expect(await listSets(exercises[0].id)).toHaveLength(3);

    await db.closeAsync();
  });

  it('4. recovers safely from an interrupted in_flight ledger record after reload without re-running completed items', async () => {
    const db = await freshDatabase();
    const {
      createExecutionToken,
      executeConfirmedBatch,
      getDurableExecutionLedgerEntry,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { addTodo, listTodos } = await import('@/features/todos/todos.data');
    const { appMetaKeys, setAppMetaJson } = await import('@/core/db/appMeta');
    resetAssistantExecutionLedgerForTest();

    // Simulate that item 1 completed before process crashed while ledger stayed `in_flight`
    const existingTodoId = await addTodo({
      title: 'Already created before crash',
      notes: '',
      dueDate: null,
      priority: 'normal',
    });
    const token = createExecutionToken();
    await setAppMetaJson(
      db as unknown as SQLite.SQLiteDatabase,
      appMetaKeys.assistantExecutionLedger,
      {
        version: 1,
        entries: {
          [token]: {
            token,
            status: 'in_flight',
            completedItemIds: ['crash_item_1'],
            createdRefs: { task_ref: existingTodoId },
            itemProgress: {},
            undoPayloads: {},
            updatedAt: new Date().toISOString(),
          },
        },
      },
    );
    resetAssistantExecutionLedgerForTest();

    const items: ProposedActionItem[] = [
      {
        itemId: 'crash_item_1',
        kind: 'create_todo',
        title: 'Already created before crash',
        summary: 'Task 1',
        payload: { title: 'Already created before crash', refKey: 'task_ref' },
      },
      {
        itemId: 'crash_item_2',
        kind: 'edit_todo',
        title: 'Add note via restored ref',
        summary: 'Task 2',
        payload: { todoId: 'task_ref', notes: 'Resumed cleanly' },
      },
    ];

    const resumed = await executeConfirmedBatch({ executionToken: token, items });
    expect(resumed.status).toBe('completed');
    if (resumed.status === 'completed') {
      expect(resumed.resumedFromInterrupted).toBe(true);
      expect(resumed.outcomes[0]?.detailedStatus).toBe('resumed_already_done');
      expect(resumed.outcomes[1]?.detailedStatus).toBe('succeeded');
    }

    const todos = await listTodos();
    expect(todos.filter((t) => t.title === 'Already created before crash')).toHaveLength(1);
    expect(todos.find((t) => t.id === existingTodoId)?.notes).toBe('Resumed cleanly');

    const finalLedger = await getDurableExecutionLedgerEntry(token);
    expect(finalLedger?.status).toBe('completed');

    await db.closeAsync();
  });

  it('5. refuses Undo when the user edited the entity afterward (skipped_modified) while allowing clean Undo', async () => {
    const db = await freshDatabase();
    const {
      createExecutionToken,
      executeAssistantUndo,
      executeConfirmedBatch,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { listTodos, updateTodo } = await import('@/features/todos/todos.data');
    const { addHabit, getHabitCountByDate, incrementHabit } =
      await import('@/features/habits/habits.data');
    const { listCalorieEntries, updateCalorieEntry } =
      await import('@/features/calories/calories.data');
    const { toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    // A) create_todo -> user edits title -> Undo MUST refuse
    const createRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'undo_t1',
          kind: 'create_todo',
          title: 'Draft report',
          summary: 'Draft report',
          payload: { title: 'Draft report' },
        },
      ],
    });
    expect(createRes.status).toBe('completed');
    if (createRes.status !== 'completed') return;
    const createUndo = createRes.outcomes[0].undo!;
    expect(createUndo.kind).toBe('delete_todo');
    if (createUndo.kind !== 'delete_todo') return;

    await updateTodo(createUndo.todoId, { title: 'User edited report title' });
    const refusedTodoUndo = await executeAssistantUndo(createUndo);
    expect(refusedTodoUndo.ok).toBe(false);
    expect(refusedTodoUndo.status).toBe('skipped_modified');
    expect(
      (await listTodos()).some(
        (t) =>
          t.id === createUndo.todoId && t.title === 'User edited report title' && !t.deleted_at,
      ),
    ).toBe(true);

    // B) complete_todo -> user edits notes afterward -> Undo MUST refuse
    const compRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'undo_t2',
          kind: 'complete_todo',
          title: 'Complete report',
          summary: 'Complete report',
          payload: { todoId: createUndo.todoId, title: 'User edited report title' },
        },
      ],
    });
    expect(compRes.status).toBe('completed');
    if (compRes.status !== 'completed') return;
    const compUndo = compRes.outcomes[0].undo!;
    await updateTodo(createUndo.todoId, { notes: 'Added post-completion notes' });
    const refusedCompUndo = await executeAssistantUndo(compUndo);
    expect(refusedCompUndo.ok).toBe(false);
    expect(refusedCompUndo.status).toBe('skipped_modified');
    expect((await listTodos()).find((t) => t.id === createUndo.todoId)?.completed).toBe(1);

    // C) log_habit_progress -> user logs another +1 afterward -> Undo MUST refuse
    const today = toDateKey();
    const habitId = await addHabit('Read', 2, 'evening');
    const habitLogRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'undo_h1',
          kind: 'log_habit_progress',
          title: 'Log +1 Read',
          summary: 'Log +1 Read',
          payload: { habitId, habitName: 'Read', delta: 1, dateKey: today },
        },
      ],
    });
    expect(habitLogRes.status).toBe('completed');
    if (habitLogRes.status !== 'completed') return;
    const habitUndo = habitLogRes.outcomes[0].undo!;
    await incrementHabit(habitId, today); // user logs another +1 -> count is now 2
    const refusedHabitUndo = await executeAssistantUndo(habitUndo);
    expect(refusedHabitUndo.ok).toBe(false);
    expect(refusedHabitUndo.status).toBe('skipped_modified');
    expect(await getHabitCountByDate(habitId, today)).toBe(2);

    // D) log_nutrition_entry -> user edits calories afterward -> Undo MUST refuse
    const mealRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'undo_c1',
          kind: 'log_nutrition_entry',
          title: 'Log Oatmeal',
          summary: 'Log Oatmeal',
          payload: {
            foodName: 'Oatmeal',
            calories: 300,
            protein: 10,
            carbs: 50,
            fats: 6,
            mealType: 'breakfast',
            consumedOn: today,
          },
        },
      ],
    });
    expect(mealRes.status).toBe('completed');
    if (mealRes.status !== 'completed') return;
    const mealUndo = mealRes.outcomes[0].undo!;
    expect(mealUndo.kind).toBe('delete_calorie_entry');
    if (mealUndo.kind !== 'delete_calorie_entry') return;
    await updateCalorieEntry(mealUndo.entryId, {
      foodName: 'Oatmeal with berries',
      calories: 420,
      protein: 12,
      carbs: 65,
      fats: 8,
      fiber: 6,
      mealType: 'breakfast',
      consumedOn: today,
    });
    const refusedMealUndo = await executeAssistantUndo(mealUndo);
    expect(refusedMealUndo.ok).toBe(false);
    expect(refusedMealUndo.status).toBe('skipped_modified');
    const modifiedMeal = (await listCalorieEntries()).find((e) => e.id === mealUndo.entryId);
    expect(modifiedMeal?.food_name).toBe('Oatmeal with berries');
    expect(modifiedMeal?.calories).toBe(368);

    // E) Unmodified meal Undo succeeds cleanly
    const cleanMealRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'undo_c2',
          kind: 'log_nutrition_entry',
          title: 'Log Apple',
          summary: 'Log Apple',
          payload: {
            foodName: 'Apple',
            calories: 95,
            protein: 0.5,
            carbs: 25,
            fats: 0.3,
            mealType: 'snack',
            consumedOn: today,
          },
        },
      ],
    });
    expect(cleanMealRes.status).toBe('completed');
    if (cleanMealRes.status !== 'completed') return;
    const cleanUndo = await executeAssistantUndo(cleanMealRes.outcomes[0].undo!);
    expect(cleanUndo).toMatchObject({ ok: true, status: 'undone' });

    await db.closeAsync();
  });

  it('6. detects stale state across mutable fields and child records (todos, habits+completions, routines+exercises+sets, linked rules)', async () => {
    const db = await freshDatabase();
    const {
      computeTargetStateHash,
      createExecutionToken,
      executeConfirmedBatch,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { addTodo, updateTodo } = await import('@/features/todos/todos.data');
    const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
    const { addExercise, addRoutine, addSet, listRoutines, updateSetPrescription } =
      await import('@/features/workout/workout.data');
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    // A) Todo notes change detected
    const todoId = await addTodo({
      title: 'Check notes hash',
      notes: 'v1',
      dueDate: null,
      priority: 'normal',
    });
    const todoItem: ProposedActionItem = {
      itemId: 'stale_todo',
      kind: 'edit_todo',
      title: 'Edit todo',
      summary: 'Edit todo',
      payload: { todoId, title: 'Updated' },
    };
    todoItem.expectedStateHash = await computeTargetStateHash(todoItem);
    await updateTodo(todoId, { notes: 'v2 user edit' });
    const todoStale = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [todoItem],
    });
    expect(todoStale.status).toBe('stale');
    expect(todoStale.outcomes?.[0]?.detailedStatus).toBe('skipped_stale');

    // B) Habit today's completion count change detected
    const today = toDateKey();
    const habitId = await addHabit('Stretch', 2, 'morning');
    const habitItem: ProposedActionItem = {
      itemId: 'stale_habit',
      kind: 'log_habit_progress',
      title: 'Log stretch',
      summary: 'Log stretch',
      payload: { habitId, habitName: 'Stretch', delta: 1, dateKey: today },
    };
    habitItem.expectedStateHash = await computeTargetStateHash(habitItem);
    await incrementHabit(habitId, today);
    const habitStale = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [habitItem],
    });
    expect(habitStale.status).toBe('stale');

    // C) Workout routine child exercise / child set change detected
    await addRoutine('Push Routine', '');
    const routineId = (await listRoutines())[0].id;
    const exerciseId = await addExercise({ routineId, name: 'Dips', sortOrder: 1 });
    const setId = await addSet({
      exerciseId,
      activeSeconds: 45,
      restSeconds: 60,
      targetRepsMin: 10,
      targetRepsMax: 10,
      targetLoad: 0,
    });
    const routineItem: ProposedActionItem = {
      itemId: 'stale_routine',
      kind: 'add_workout_exercises',
      title: 'Add pushups',
      summary: 'Add pushups',
      payload: { routineId, exercises: [{ name: 'Push-up', sets: 3, reps: 12 }] },
    };
    routineItem.expectedStateHash = await computeTargetStateHash(routineItem);
    // Mutate only a child set prescription (routine row itself is untouched!)
    await updateSetPrescription(setId, { targetRepsMin: 15, targetRepsMax: 15 });
    const routineStale = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [routineItem],
    });
    expect(routineStale.status).toBe('stale');

    // D) Linked action rules change detected
    const linkItem: ProposedActionItem = {
      itemId: 'stale_link',
      kind: 'create_linked_action',
      title: 'Link todo to habit',
      summary: 'Link todo to habit',
      payload: {
        sourceFeature: 'todos',
        sourceEntityType: 'todo',
        sourceEntityId: todoId,
        triggerType: 'todo.completed',
        targetFeature: 'habits',
        targetEntityId: habitId,
      },
    };
    linkItem.expectedStateHash = await computeTargetStateHash(linkItem);
    await replaceLinkedActionRulesForSourceEntity({
      feature: 'todos',
      entityType: 'todo',
      entityId: todoId,
      rules: [
        {
          triggerType: 'todo.completed',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: habitId,
            effect: {
              kind: 'progress',
              type: 'habit.increment',
              amount: 1,
              dateStrategy: 'source_date',
            },
          },
          status: 'active',
        },
      ],
    });
    const linkStale = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [linkItem],
    });
    expect(linkStale.status).toBe('stale');

    await db.closeAsync();
  });

  it('7. enforces 64-entry LRU eviction in app_meta and never leaks ledger or credentials into backups', async () => {
    const db = await freshDatabase();
    const {
      ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES,
      executeConfirmedBatch,
      getDurableExecutionLedgerEntry,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { appMetaKeys, getAppMetaJson } = await import('@/core/db/appMeta');
    const { exportPortableBackup } = await import('@/core/portable/portableExport');
    const { readRecoverableSettings } = await import('@/core/backup/backupSettings');
    resetAssistantExecutionLedgerForTest();

    expect(appMetaKeys.assistantExecutionLedger.key).toBe('assistant.execution_ledger.v1');
    expect(appMetaKeys.assistantExecutionLedger.backupPolicy).toBe('local_only');
    expect(ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES).toBe(64);

    // Execute 70 distinct tokens
    const tokens: string[] = [];
    for (let i = 0; i < 70; i += 1) {
      const token = `aitok_lru_${String(i).padStart(3, '0')}`;
      tokens.push(token);
      const res = await executeConfirmedBatch({
        executionToken: token,
        items: [
          {
            itemId: `lru_item_${i}`,
            kind: 'create_todo',
            title: `LRU task ${i}`,
            summary: `LRU task ${i}`,
            payload: { title: `LRU task ${i}` },
          },
        ],
      });
      expect(res.status).toBe('completed');
    }

    const sqlDb = db as unknown as SQLite.SQLiteDatabase;
    const stored = await getAppMetaJson<{
      version: 1;
      entries: Record<string, { token: string; updatedAt: string }>;
    }>(sqlDb, appMetaKeys.assistantExecutionLedger);
    expect(stored).not.toBeNull();
    const storedKeys = Object.keys(stored!.entries);
    expect(storedKeys).toHaveLength(64);

    // Oldest 6 evicted, newest 64 retained
    for (let i = 0; i < 6; i += 1) {
      expect(await getDurableExecutionLedgerEntry(tokens[i])).toBeNull();
    }
    for (let i = 6; i < 70; i += 1) {
      expect(await getDurableExecutionLedgerEntry(tokens[i])).not.toBeNull();
    }

    // Never leaks into portable backup (default or opt-in) or cloud recoverable settings
    const defaultExport = await exportPortableBackup();
    expect(defaultExport.ok).toBe(true);
    if (defaultExport.ok) {
      expect(defaultExport.json).not.toContain('assistant.execution_ledger.v1');
      expect(defaultExport.json).not.toContain('aitok_lru_069');
    }
    const optInExport = await exportPortableBackup({ includeAiConversations: true });
    expect(optInExport.ok).toBe(true);
    if (optInExport.ok) {
      expect(optInExport.json).not.toContain('assistant.execution_ledger.v1');
      expect(optInExport.json).not.toContain('aitok_lru_069');
    }
    const recoverableSettings = await readRecoverableSettings(sqlDb);
    expect(JSON.stringify(recoverableSettings)).not.toContain('assistant.execution_ledger.v1');
    expect(JSON.stringify(recoverableSettings)).not.toContain('aitok_lru_069');

    await db.closeAsync();
  });

  it('8. fails honestly on silent data-layer no-ops (binary habit at cap, missing/archived habit, missing/deleted todo) without emitting hazardous Undo', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { dispatchAllowlistedTool } = await import('@/features/assistant/toolRegistry');
    const { addHabit, archiveHabit, getHabitCountByDate, incrementHabit } =
      await import('@/features/habits/habits.data');
    const { addTodo, removeTodo } = await import('@/features/todos/todos.data');
    const { addLocalDays, toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    const today = toDateKey();

    // A) Binary habit already completed by user -> log_habit_progress fails and emits NO Undo
    const binaryHabitId = await addHabit('Meditate', 1, 'morning');
    await incrementHabit(binaryHabitId, today);
    expect(await getHabitCountByDate(binaryHabitId, today)).toBe(1);

    const binaryLogRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'noop_binary_1',
          kind: 'log_habit_progress',
          title: 'Log +1 Meditate',
          summary: 'Log +1 Meditate',
          payload: { habitId: binaryHabitId, habitName: 'Meditate', delta: 1, dateKey: today },
        },
      ],
    });
    expect(binaryLogRes.status).toBe('failed');
    if (binaryLogRes.status === 'failed') {
      expect(binaryLogRes.outcomes[0]?.status).toBe('failed');
      expect(binaryLogRes.outcomes[0]?.undo).toBeUndefined();
    }
    expect(await getHabitCountByDate(binaryHabitId, today)).toBe(1);

    // Same via toolRegistry auto-execution path: no success_undo card emitted
    const toolRes = await dispatchAllowlistedTool(
      'log_habit_progress',
      { habitId: binaryHabitId, delta: 1 },
      {},
    );
    expect(toolRes.cards).toHaveLength(0);
    expect(JSON.parse(toolRes.toolResponseText).executed).toBe(false);
    expect(await getHabitCountByDate(binaryHabitId, today)).toBe(1);

    // B) Archived habit and unscheduled-weekday habit -> fail honestly
    const archivedHabitId = await addHabit('Journal', 2, 'evening');
    await archiveHabit(archivedHabitId, today);
    const archivedRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'noop_archived_1',
          kind: 'log_habit_progress',
          title: 'Log archived habit',
          summary: 'Log archived habit',
          payload: { habitId: archivedHabitId, delta: 1, dateKey: today },
        },
      ],
    });
    expect(archivedRes.status).toBe('failed');

    const tomorrow = addLocalDays(today, 1);
    const tomorrowIsoDay = new Date(`${tomorrow}T12:00:00`).getDay();
    const tomorrowHabitWeekday = (tomorrowIsoDay === 0 ? 7 : tomorrowIsoDay) as
      1 | 2 | 3 | 4 | 5 | 6 | 7;
    const otherWeekday = ((tomorrowHabitWeekday % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    const unscheduledHabitId = await addHabit('Weekend Only', 1, 'anytime', undefined, undefined, [
      otherWeekday,
    ]);
    const unscheduledRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'noop_unscheduled_1',
          kind: 'log_habit_progress',
          title: 'Log unscheduled habit',
          summary: 'Log unscheduled habit',
          payload: { habitId: unscheduledHabitId, delta: 1, dateKey: tomorrow },
        },
      ],
    });
    expect(unscheduledRes.status).toBe('failed');

    // C) Missing and soft-deleted todos fail honestly for complete_todo, edit_todo, reschedule_todo
    const deletedTodoId = await addTodo({
      title: 'Soon deleted',
      notes: '',
      dueDate: null,
      priority: 'normal',
    });
    await removeTodo(deletedTodoId);

    const todoFailRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'noop_complete_missing',
          kind: 'complete_todo',
          title: 'Complete missing',
          summary: 'Complete missing',
          payload: { todoId: 'todo_does_not_exist' },
        },
        {
          itemId: 'noop_complete_deleted',
          kind: 'complete_todo',
          title: 'Complete deleted',
          summary: 'Complete deleted',
          payload: { todoId: deletedTodoId },
        },
        {
          itemId: 'noop_edit_deleted',
          kind: 'edit_todo',
          title: 'Edit deleted',
          summary: 'Edit deleted',
          payload: { todoId: deletedTodoId, title: 'Ghost edit' },
        },
        {
          itemId: 'noop_reschedule_missing',
          kind: 'reschedule_todo',
          title: 'Reschedule missing',
          summary: 'Reschedule missing',
          payload: { todoId: 'todo_missing_2', dueDate: today },
        },
      ],
    });
    expect(todoFailRes.status).toBe('failed');
    if (todoFailRes.status === 'failed') {
      expect(todoFailRes.outcomes).toHaveLength(4);
      expect(todoFailRes.outcomes.every((o) => o.status === 'failed')).toBe(true);
      expect(todoFailRes.outcomes.every((o) => o.undo === undefined)).toBe(true);
    }

    await db.closeAsync();
  });

  it('9. attaches expectedStateHash on propose_linked_action and rejects stale/deleted source or target entities in create_linked_action', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { dispatchAllowlistedTool } = await import('@/features/assistant/toolRegistry');
    const { addTodo, removeTodo } = await import('@/features/todos/todos.data');
    const { addHabit, deleteHabit } = await import('@/features/habits/habits.data');
    const { addRoutine, deleteRoutine, listRoutines } =
      await import('@/features/workout/workout.data');
    const { listLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    resetAssistantExecutionLedgerForTest();

    const todoId = await addTodo({
      title: 'Run 5k',
      notes: '',
      dueDate: null,
      priority: 'normal',
    });
    const habitId = await addHabit('Cardio', 1, 'anytime');

    // A) propose_linked_action attaches expectedStateHash and detects target deletion as stale
    const proposed1 = await dispatchAllowlistedTool(
      'propose_linked_action',
      {
        sourceFeature: 'todos',
        sourceEntityType: 'todo',
        sourceEntityId: todoId,
        triggerType: 'todo.completed',
        targetFeature: 'habits',
        targetEntityId: habitId,
        plainSummary: 'Completing Run 5k logs Cardio',
      },
      {},
    );
    expect(proposed1.cards).toHaveLength(1);
    const previewCard1 = proposed1.cards[0];
    expect(previewCard1?.type).toBe('action_preview');
    if (!previewCard1 || previewCard1.type !== 'action_preview') return;
    expect(previewCard1.action.expectedStateHash).toBeTruthy();

    await deleteHabit(habitId);

    const staleTargetRes = await executeConfirmedBatch({
      executionToken: previewCard1.executionToken,
      items: [previewCard1.action],
    });
    expect(staleTargetRes.status).toBe('stale');
    expect(
      await listLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
      }),
    ).toHaveLength(0);

    // B) Source deletion between propose_linked_action and confirm also rejects as stale
    const habit2Id = await addHabit('Mobility', 1, 'anytime');
    const proposed2 = await dispatchAllowlistedTool(
      'propose_linked_action',
      {
        sourceFeature: 'todos',
        sourceEntityType: 'todo',
        sourceEntityId: todoId,
        triggerType: 'todo.completed',
        targetFeature: 'habits',
        targetEntityId: habit2Id,
        plainSummary: 'Completing Run 5k logs Mobility',
      },
      {},
    );
    const previewCard2 = proposed2.cards[0];
    if (!previewCard2 || previewCard2.type !== 'action_preview') return;

    await removeTodo(todoId);

    const staleSourceRes = await executeConfirmedBatch({
      executionToken: previewCard2.executionToken,
      items: [previewCard2.action],
    });
    expect(staleSourceRes.status).toBe('stale');

    // C) Direct execution without expectedStateHash still verifies entity existence and rejects deleted entities
    const directNoHashRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'direct_deleted_link',
          kind: 'create_linked_action',
          title: 'Direct link with deleted source',
          summary: 'Direct link with deleted source',
          payload: {
            sourceFeature: 'todos',
            sourceEntityType: 'todo',
            sourceEntityId: todoId,
            triggerType: 'todo.completed',
            targetFeature: 'habits',
            targetEntityId: habit2Id,
          },
        },
      ],
    });
    expect(directNoHashRes.status).toBe('failed');
    expect(
      await listLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: todoId,
      }),
    ).toHaveLength(0);

    // D) Workout routine entity deletion between propose_linked_action and confirm rejects as stale
    await addRoutine('Conditioning', '');
    const routineId = (await listRoutines())[0].id;
    const proposedRoutineLink = await dispatchAllowlistedTool(
      'propose_linked_action',
      {
        sourceFeature: 'habits',
        sourceEntityType: 'habit',
        sourceEntityId: habit2Id,
        triggerType: 'habit.completed_for_day',
        targetFeature: 'workout',
        targetEntityId: routineId,
        plainSummary: 'Completing Mobility logs Conditioning',
      },
      {},
    );
    const routineCard = proposedRoutineLink.cards[0];
    expect(routineCard?.type).toBe('action_preview');
    if (!routineCard || routineCard.type !== 'action_preview') return;
    expect(routineCard.action.expectedStateHash).toBeTruthy();

    await deleteRoutine(routineId);
    const staleRoutineLinkRes = await executeConfirmedBatch({
      executionToken: routineCard.executionToken,
      items: [routineCard.action],
    });
    expect(staleRoutineLinkRes.status).toBe('stale');

    await db.closeAsync();
  });

  it('10. prevents concurrent executeAssistantUndo TOCTOU double-decrement on reverse_habit_increment', async () => {
    const db = await freshDatabase();
    const {
      createExecutionToken,
      executeAssistantUndo,
      executeConfirmedBatch,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { addHabit, getHabitCountByDate, incrementHabit } =
      await import('@/features/habits/habits.data');
    const { toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    const today = toDateKey();
    const habitId = await addHabit('Hydrate', 5, 'anytime');
    await incrementHabit(habitId, today); // pre-existing count = 1

    const logRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'concurrent_undo_h1',
          kind: 'log_habit_progress',
          title: 'Log +1 Hydrate',
          summary: 'Log +1 Hydrate',
          payload: { habitId, habitName: 'Hydrate', delta: 1, dateKey: today },
        },
      ],
    });
    expect(logRes.status).toBe('completed');
    if (logRes.status !== 'completed') return;
    expect(await getHabitCountByDate(habitId, today)).toBe(2);

    const undo = logRes.outcomes[0].undo!;
    const [u1, u2] = await Promise.all([executeAssistantUndo(undo), executeAssistantUndo(undo)]);

    const succeeded = [u1, u2].filter((r) => r.ok);
    const rejected = [u1, u2].filter((r) => !r.ok);
    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({
      ok: false,
      status: 'skipped_modified',
      message: 'Undo is already in progress.',
    });
    // Pre-existing count 1 MUST remain intact (decremented at most once: 2 -> 1, never 0!)
    expect(await getHabitCountByDate(habitId, today)).toBe(1);

    await db.closeAsync();
  });

  it('11. returns accurate priorStatus & outcomes on already_executed and maps UI card recovery without deadlocks', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { applyActionPreviewExecutionResult, applyBatchConfirmationExecutionResult } =
      await import('@/features/assistant/cardSchemas');
    resetAssistantExecutionLedgerForTest();

    // A) Completed single action -> already_executed reports priorStatus: 'completed' -> ActionPreviewCard maps to 'confirmed'
    const completedToken = createExecutionToken();
    const actionItem: ProposedActionItem = {
      itemId: 'prior_ok_1',
      kind: 'create_todo',
      title: 'Write tests',
      summary: 'Write tests',
      payload: { title: 'Write tests' },
    };
    const firstOk = await executeConfirmedBatch({
      executionToken: completedToken,
      items: [actionItem],
    });
    expect(firstOk.status).toBe('completed');

    resetAssistantExecutionLedgerForTest();
    const dupOk = await executeConfirmedBatch({
      executionToken: completedToken,
      items: [actionItem],
    });
    expect(dupOk.status).toBe('already_executed');
    if (dupOk.status === 'already_executed') {
      expect(dupOk.priorStatus).toBe('completed');
      expect(dupOk.outcomes?.[0]?.status).toBe('succeeded');
    }

    const recoveredPreview = applyActionPreviewExecutionResult(
      {
        type: 'action_preview',
        id: 'card_prev_1',
        executionToken: completedToken,
        title: 'Create task',
        action: actionItem,
        state: 'pending',
      },
      actionItem,
      dupOk,
    );
    expect(recoveredPreview.state).toBe('confirmed');

    // B) Partial failure -> reload before UI updated -> already_executed reports priorStatus: 'partial_failure' & unlocks retry
    const partialToken = createExecutionToken();
    const partialItems: ProposedActionItem[] = [
      {
        itemId: 'prior_pf_1',
        kind: 'create_todo',
        title: 'Valid item',
        summary: 'Valid item',
        payload: { title: 'Valid item' },
      },
      {
        itemId: 'prior_pf_2',
        kind: 'create_todo',
        title: 'Blank item',
        summary: 'Blank item',
        payload: { title: '' },
      },
    ];
    const firstPartial = await executeConfirmedBatch({
      executionToken: partialToken,
      items: partialItems,
    });
    expect(firstPartial.status).toBe('partial_failure');

    resetAssistantExecutionLedgerForTest();
    const dupPartial = await executeConfirmedBatch({
      executionToken: partialToken,
      items: partialItems,
    });
    expect(dupPartial.status).toBe('already_executed');
    if (dupPartial.status === 'already_executed') {
      expect(dupPartial.priorStatus).toBe('partial_failure');
      expect(dupPartial.outcomes?.find((o) => o.itemId === 'prior_pf_1')?.status).toBe('succeeded');
      expect(dupPartial.outcomes?.find((o) => o.itemId === 'prior_pf_2')?.status).toBe('failed');
    }

    const recoveredBatch = applyBatchConfirmationExecutionResult(
      {
        type: 'batch_confirmation',
        id: 'card_batch_1',
        executionToken: partialToken,
        title: 'Batch',
        items: partialItems,
        state: 'pending',
      },
      dupPartial,
    );
    expect(recoveredBatch.state).toBe('partial_failure');
    expect(recoveredBatch.items[0]?.status).toBe('succeeded');
    expect(recoveredBatch.items[1]?.status).toBe('failed');

    // C) Total failure -> already_executed reports priorStatus: 'failed' -> BatchConfirmationCard maps to 'partial_failure'
    const failedToken = createExecutionToken();
    const failedItems: ProposedActionItem[] = [
      {
        itemId: 'prior_fail_1',
        kind: 'create_todo',
        title: 'Blank task',
        summary: 'Blank task',
        payload: { title: '' },
      },
    ];
    const firstFailed = await executeConfirmedBatch({
      executionToken: failedToken,
      items: failedItems,
    });
    expect(firstFailed.status).toBe('failed');

    const dupFailed = await executeConfirmedBatch({
      executionToken: failedToken,
      items: failedItems,
    });
    expect(dupFailed.status).toBe('already_executed');
    if (dupFailed.status === 'already_executed') {
      expect(dupFailed.priorStatus).toBe('failed');
    }
    const recoveredFailedBatch = applyBatchConfirmationExecutionResult(
      {
        type: 'batch_confirmation',
        id: 'card_batch_2',
        executionToken: failedToken,
        title: 'Failed batch',
        items: failedItems,
        state: 'pending',
      },
      dupFailed,
    );
    expect(recoveredFailedBatch.state).toBe('partial_failure');

    await db.closeAsync();
  });

  it('12. still enforces stale-state revalidation on retry when itemProgress has zero committed sub-writes', async () => {
    const db = await freshDatabase();
    const {
      computeTargetStateHash,
      createExecutionToken,
      executeConfirmedBatch,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const { addExercise, addRoutine, listExercises, listRoutines } =
      await import('@/features/workout/workout.data');
    const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
    const { appMetaKeys, getAppMetaJson, setAppMetaJson } = await import('@/core/db/appMeta');
    const { toDateKey } = await import('@/lib/time');
    resetAssistantExecutionLedgerForTest();

    // A) add_workout_exercises fails on exercise #0 (zero sub-writes committed)
    await addRoutine('Strength Base', '');
    const routineId = (await listRoutines())[0].id;
    const tokenA = createExecutionToken();
    const addExItem: ProposedActionItem = {
      itemId: 'zero_prog_ex_1',
      kind: 'add_workout_exercises',
      title: 'Add Bench Press',
      summary: 'Add Bench Press',
      payload: {
        routineId,
        exercises: [{ name: 'X'.repeat(140), sets: 3, reps: 5 }],
      },
    };
    addExItem.expectedStateHash = await computeTargetStateHash(addExItem);

    const failAttempt = await executeConfirmedBatch({
      executionToken: tokenA,
      items: [addExItem],
    });
    expect(failAttempt.status).toBe('failed');
    expect(await listExercises(routineId)).toHaveLength(0);

    // Even if a zero-progress itemProgress record exists in the ledger, stale check must still run
    const sqlDb = db as unknown as SQLite.SQLiteDatabase;
    const storeA = (await getAppMetaJson<{
      version: 1;
      entries: Record<string, Record<string, unknown>>;
    }>(sqlDb, appMetaKeys.assistantExecutionLedger))!;
    storeA.entries[tokenA].itemProgress = {
      zero_prog_ex_1: {
        kind: 'add_workout_exercises',
        routineId,
        baseSortOrder: 0,
        exercises: [],
      },
    };
    await setAppMetaJson(sqlDb, appMetaKeys.assistantExecutionLedger, storeA);
    resetAssistantExecutionLedgerForTest();

    // Mutate routine manually before retry
    await addExercise({ routineId, name: 'Manual Squat', sortOrder: 1 });

    // Fix payload and retry -> MUST reject as stale because zero sub-writes were committed
    (addExItem.payload.exercises as { name: string; sets: number; reps: number }[])[0].name =
      'Bench Press';
    const staleRetryA = await executeConfirmedBatch({
      executionToken: tokenA,
      items: [addExItem],
      isRetryOfPartialFailure: true,
    });
    expect(staleRetryA.status).toBe('stale');

    // B) log_habit_progress with zero appliedDelta (appliedDelta: 0) still enforces stale check on retry
    const today = toDateKey();
    const habitId = await addHabit('Steps', 3, 'anytime');
    const tokenB = createExecutionToken();
    const habitItem: ProposedActionItem = {
      itemId: 'zero_prog_habit_1',
      kind: 'log_habit_progress',
      title: 'Log +1 Steps',
      summary: 'Log +1 Steps',
      payload: { habitId, habitName: 'Steps', delta: 1, dateKey: today },
    };
    habitItem.expectedStateHash = await computeTargetStateHash(habitItem);

    const storeB = (await getAppMetaJson<{
      version: 1;
      entries: Record<string, Record<string, unknown>>;
    }>(sqlDb, appMetaKeys.assistantExecutionLedger))!;
    storeB.entries[tokenB] = {
      token: tokenB,
      status: 'failed',
      completedItemIds: [],
      createdRefs: {},
      itemProgress: {
        zero_prog_habit_1: {
          kind: 'log_habit_progress',
          habitId,
          dateKey: today,
          appliedDelta: 0,
        },
      },
      undoPayloads: {},
      updatedAt: new Date().toISOString(),
    };
    await setAppMetaJson(sqlDb, appMetaKeys.assistantExecutionLedger, storeB);
    resetAssistantExecutionLedgerForTest();

    // User manually logs progress before retry
    await incrementHabit(habitId, today);

    const staleRetryB = await executeConfirmedBatch({
      executionToken: tokenB,
      items: [habitItem],
      isRetryOfPartialFailure: true,
    });
    expect(staleRetryB.status).toBe('stale');

    await db.closeAsync();
  });

  it('13. resolves built-in catalog identity and infers strength/cardio/timed modality instead of defaulting to timed in create_workout_routine and add_workout_exercises', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { getRoutineWithExercises, listExercises, listRoutines, listSets } =
      await import('@/features/workout/workout.data');
    const { buildSessionExerciseInputs, buildTimerSequence } =
      await import('@/features/workout/workout.domain');
    resetAssistantExecutionLedgerForTest();

    // 1. create_workout_routine: built-in rep/load ('Romanian deadlifts'), custom rep/load, and timed ('Plank')
    const createRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'wrk_modality_create_1',
          kind: 'create_workout_routine',
          title: 'Create Posterior Chain Routine',
          summary: 'Posterior chain routine',
          payload: {
            name: 'Posterior Chain',
            exercises: [
              { name: 'Romanian deadlifts', sets: 3, reps: 8, load: 80 },
              { name: 'Goblet Squat', sets: [{ reps: 10, weightKg: 24 }] },
              { name: 'Plank', sets: 2, durationSeconds: 60 },
            ],
          },
        },
      ],
    });
    expect(createRes.status).toBe('completed');

    const routines = await listRoutines();
    expect(routines).toHaveLength(1);
    const routineId = routines[0].id;
    const afterCreateExercises = await listExercises(routineId);
    expect(afterCreateExercises).toHaveLength(3);

    const rdlCreate = afterCreateExercises[0];
    expect(rdlCreate.name).toBe('Romanian deadlifts');
    expect(rdlCreate.catalog_exercise_id).toBe('builtin_romanian_deadlift');
    expect(rdlCreate.modality).toBe('weighted_strength');
    expect(rdlCreate.supports_external_load).toBe(1);
    const rdlCreateSets = await listSets(rdlCreate.id);
    expect(rdlCreateSets).toHaveLength(3);
    expect(rdlCreateSets[0]).toMatchObject({
      target_reps_min: 8,
      target_reps_max: 8,
      target_load: 80,
    });

    const gobletCreate = afterCreateExercises[1];
    expect(gobletCreate.catalog_exercise_id).toBeNull();
    expect(gobletCreate.modality).toBe('weighted_strength');
    expect(gobletCreate.supports_external_load).toBe(1);
    const gobletSets = await listSets(gobletCreate.id);
    expect(gobletSets).toHaveLength(1);
    expect(gobletSets[0]).toMatchObject({
      target_reps_min: 10,
      target_reps_max: 10,
      target_load: 24,
    });

    const plankCreate = afterCreateExercises[2];
    expect(plankCreate.catalog_exercise_id).toBe('builtin_plank');
    expect(plankCreate.modality).toBe('timed');
    const plankSets = await listSets(plankCreate.id);
    expect(plankSets).toHaveLength(2);
    expect(plankSets[0]).toMatchObject({
      active_seconds: 60,
      target_duration_seconds: 60,
      target_reps_min: null,
    });

    // 2. add_workout_exercises: built-in alias ('rdl'), custom rep/load, and cardio ('Treadmill Run')
    const addRes = await executeConfirmedBatch({
      executionToken: createExecutionToken(),
      items: [
        {
          itemId: 'wrk_modality_add_1',
          kind: 'add_workout_exercises',
          title: 'Add accessory exercises',
          summary: 'Add RDL alias, custom curl, and treadmill run',
          payload: {
            routineId,
            exercises: [
              { name: 'rdl', sets: 2, reps: 10, load: 70 },
              { name: 'Incline Dumbbell Curl', sets: 3, reps: 12, load: 12 },
              { name: 'Treadmill Run', sets: 1, durationSeconds: 900, distance: 2.5 },
            ],
          },
        },
      ],
    });
    expect(addRes.status).toBe('completed');

    const allExercises = await listExercises(routineId);
    expect(allExercises).toHaveLength(6);

    const rdlAlias = allExercises[3];
    expect(rdlAlias.catalog_exercise_id).toBe('builtin_romanian_deadlift');
    expect(rdlAlias.modality).toBe('weighted_strength');
    expect(rdlAlias.supports_external_load).toBe(1);

    const inclineCurl = allExercises[4];
    expect(inclineCurl.catalog_exercise_id).toBeNull();
    expect(inclineCurl.modality).toBe('weighted_strength');
    expect(inclineCurl.supports_external_load).toBe(1);

    const runAdded = allExercises[5];
    expect(runAdded.catalog_exercise_id).toBe('builtin_treadmill_run');
    expect(runAdded.modality).toBe('cardio');
    const runSets = await listSets(runAdded.id);
    expect(runSets).toHaveLength(1);
    expect(runSets[0]).toMatchObject({
      target_duration_seconds: 900,
      target_distance: 2.5,
      target_reps_min: null,
    });

    // Verify WorkoutSessionScreen's sequence builder receives weighted_strength (not timed)
    const fullRoutine = await getRoutineWithExercises(routineId);
    expect(fullRoutine).not.toBeNull();
    const timerSequence = buildTimerSequence(buildSessionExerciseInputs(fullRoutine!));
    const rdlPhase = timerSequence.find(
      (phase) => phase.exerciseName === 'Romanian deadlifts' && phase.phase === 'active',
    );
    const rdlAliasPhase = timerSequence.find(
      (phase) => phase.exerciseName === 'rdl' && phase.phase === 'active',
    );
    const runPhase = timerSequence.find(
      (phase) => phase.exerciseName === 'Treadmill Run' && phase.phase === 'active',
    );
    expect(rdlPhase?.modality).toBe('weighted_strength');
    expect(rdlPhase?.supportsExternalLoad).toBe(true);
    expect(rdlAliasPhase?.modality).toBe('weighted_strength');
    expect(runPhase?.modality).toBe('cardio');

    await db.closeAsync();
  });

  it('14. checkpoints modify_workout_sets per set so mid-action retry passes stale validation, skips updated sets, rejects genuine external edits, and supports safe Undo', async () => {
    const db = await freshDatabase();
    try {
      const {
        computeTargetStateHash,
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        getDurableExecutionLedgerEntry,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const workoutData = await import('@/features/workout/workout.data');
      resetAssistantExecutionLedgerForTest();

      await workoutData.addRoutine('Upper Strength', '');
      const routineId = (await workoutData.listRoutines())[0].id;

      const createExerciseWithThreeSets = async (name: string) => {
        const exerciseId = await workoutData.addExercise({
          routineId,
          name,
          sortOrder: (await workoutData.listExercises(routineId)).length + 1,
          modality: 'weighted_strength',
          supportsExternalLoad: true,
        });
        const s1 = await workoutData.addSet({
          exerciseId,
          activeSeconds: 45,
          restSeconds: 60,
          targetRepsMin: 8,
          targetRepsMax: 8,
          targetLoad: 60,
        });
        const s2 = await workoutData.addSet({
          exerciseId,
          activeSeconds: 45,
          restSeconds: 75,
          targetRepsMin: 8,
          targetRepsMax: 10,
          targetLoad: 65,
        });
        const s3 = await workoutData.addSet({
          exerciseId,
          activeSeconds: 45,
          restSeconds: 90,
          targetRepsMin: 10,
          targetRepsMax: 12,
          targetLoad: 70,
        });
        return { exerciseId, setIds: [s1, s2, s3] as const };
      };

      // A) 3-set update fails transiently on 2nd updateSetPrescription call, then retries cleanly and supports Safe Undo
      const exA = await createExerciseWithThreeSets('Bench Press');
      const itemA: ProposedActionItem = {
        itemId: 'mod_sets_a',
        kind: 'modify_workout_sets',
        title: 'Update Bench Press sets',
        summary: 'Update 3 sets to 12 reps @ 80 kg, 120s rest',
        payload: {
          exerciseId: exA.exerciseId,
          reps: 12,
          load: 80,
          restSeconds: 120,
        },
      };
      itemA.expectedStateHash = await computeTargetStateHash(itemA);

      const originalUpdateSetPrescription = workoutData.updateSetPrescription;
      const attempt1Calls: string[] = [];
      let transientSpy = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockImplementation(async (setId, updates) => {
          attempt1Calls.push(setId);
          if (attempt1Calls.length === 2) {
            throw new Error('Transient set 2 failure');
          }
          return originalUpdateSetPrescription(setId, updates);
        });

      const tokenA = createExecutionToken();
      const attempt1 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [itemA],
      });
      transientSpy.mockRestore();

      expect(attempt1.status).toBe('failed');
      expect(attempt1Calls).toEqual([exA.setIds[0], exA.setIds[1]]);

      // Set 1 committed; Sets 2 & 3 remained untouched
      const afterFailSetsA = await workoutData.listSets(exA.exerciseId);
      expect(afterFailSetsA).toHaveLength(3);
      expect(afterFailSetsA[0]).toMatchObject({
        id: exA.setIds[0],
        target_reps_min: 12,
        target_reps_max: 12,
        target_load: 80,
        rest_seconds: 120,
      });
      expect(afterFailSetsA[1]).toMatchObject({
        id: exA.setIds[1],
        target_reps_min: 8,
        target_reps_max: 10,
        target_load: 65,
        rest_seconds: 75,
      });
      expect(afterFailSetsA[2]).toMatchObject({
        id: exA.setIds[2],
        target_reps_min: 10,
        target_reps_max: 12,
        target_load: 70,
        rest_seconds: 90,
      });

      const ledgerAfterFailA = await getDurableExecutionLedgerEntry(tokenA);
      expect(ledgerAfterFailA?.status).toBe('failed');
      const progA = ledgerAfterFailA?.itemProgress.mod_sets_a;
      expect(progA).toMatchObject({
        kind: 'modify_workout_sets',
        exerciseId: exA.exerciseId,
        updatedSetIds: [exA.setIds[0]],
        hasCommittedSubWrite: true,
      });
      if (progA?.kind === 'modify_workout_sets') {
        expect(progA.beforeSets).toHaveLength(3);
        expect(progA.beforeSets[0]).toMatchObject({
          id: exA.setIds[0],
          targetRepsMin: 8,
          targetRepsMax: 8,
          targetLoad: 60,
          restSeconds: 60,
        });
      }

      // Simulate full reload and retry with the same executionToken
      resetAssistantExecutionLedgerForTest();
      const retryCalls: string[] = [];
      const retrySpy = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockImplementation(async (setId, updates) => {
          retryCalls.push(setId);
          return originalUpdateSetPrescription(setId, updates);
        });

      const retryResA = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [itemA],
        isRetryOfPartialFailure: true,
      });
      retrySpy.mockRestore();

      expect(retryResA.status).toBe('completed');
      if (retryResA.status !== 'completed') return;
      // Set 1 was skipped; only Sets 2 & 3 were updated
      expect(retryCalls).toEqual([exA.setIds[1], exA.setIds[2]]);

      const afterRetrySetsA = await workoutData.listSets(exA.exerciseId);
      for (const s of afterRetrySetsA) {
        expect(s).toMatchObject({
          target_reps_min: 12,
          target_reps_max: 12,
          target_load: 80,
          rest_seconds: 120,
        });
      }

      const undoA = retryResA.outcomes[0]?.undo;
      expect(undoA?.kind).toBe('restore_workout_sets');
      if (!undoA || undoA.kind !== 'restore_workout_sets') return;

      const undoResA = await executeAssistantUndo(undoA);
      expect(undoResA).toMatchObject({ ok: true, status: 'undone' });

      // All 3 sets restored to their original pre-attempt-1 prescriptions!
      const afterUndoSetsA = await workoutData.listSets(exA.exerciseId);
      expect(afterUndoSetsA[0]).toMatchObject({
        id: exA.setIds[0],
        target_reps_min: 8,
        target_reps_max: 8,
        target_load: 60,
        rest_seconds: 60,
      });
      expect(afterUndoSetsA[1]).toMatchObject({
        id: exA.setIds[1],
        target_reps_min: 8,
        target_reps_max: 10,
        target_load: 65,
        rest_seconds: 75,
      });
      expect(afterUndoSetsA[2]).toMatchObject({
        id: exA.setIds[2],
        target_reps_min: 10,
        target_reps_max: 12,
        target_load: 70,
        rest_seconds: 90,
      });

      // B) External edit to an UNTOUCHED set (Set 2) after Attempt 1 fails -> Retry MUST reject as stale
      const exB = await createExerciseWithThreeSets('Incline Press');
      const itemB: ProposedActionItem = {
        itemId: 'mod_sets_b',
        kind: 'modify_workout_sets',
        title: 'Update Incline Press sets',
        summary: 'Update 3 sets to 12 reps @ 80 kg',
        payload: { exerciseId: exB.exerciseId, reps: 12, load: 80, restSeconds: 120 },
      };
      itemB.expectedStateHash = await computeTargetStateHash(itemB);

      let callsB = 0;
      transientSpy = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockImplementation(async (setId, updates) => {
          callsB += 1;
          if (callsB === 2) throw new Error('Transient set 2 failure B');
          return originalUpdateSetPrescription(setId, updates);
        });
      const tokenB = createExecutionToken();
      expect((await executeConfirmedBatch({ executionToken: tokenB, items: [itemB] })).status).toBe(
        'failed',
      );
      transientSpy.mockRestore();

      // Genuine external user edit to untouched Set 2
      await originalUpdateSetPrescription(exB.setIds[1], { targetLoad: 95 });
      resetAssistantExecutionLedgerForTest();
      const staleRetryB = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [itemB],
        isRetryOfPartialFailure: true,
      });
      expect(staleRetryB.status).toBe('stale');
      const setsAfterStaleB = await workoutData.listSets(exB.exerciseId);
      expect(setsAfterStaleB[1].target_load).toBe(95);
      expect(setsAfterStaleB[2].target_load).toBe(70);

      // C) External edit to ALREADY-UPDATED set (Set 1) after Attempt 1 fails -> Retry MUST reject as stale
      const exC = await createExerciseWithThreeSets('Overhead Press');
      const itemC: ProposedActionItem = {
        itemId: 'mod_sets_c',
        kind: 'modify_workout_sets',
        title: 'Update Overhead Press sets',
        summary: 'Update 3 sets to 12 reps @ 80 kg',
        payload: { exerciseId: exC.exerciseId, reps: 12, load: 80, restSeconds: 120 },
      };
      itemC.expectedStateHash = await computeTargetStateHash(itemC);

      let callsC = 0;
      transientSpy = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockImplementation(async (setId, updates) => {
          callsC += 1;
          if (callsC === 2) throw new Error('Transient set 2 failure C');
          return originalUpdateSetPrescription(setId, updates);
        });
      const tokenC = createExecutionToken();
      expect((await executeConfirmedBatch({ executionToken: tokenC, items: [itemC] })).status).toBe(
        'failed',
      );
      transientSpy.mockRestore();

      // Genuine external user edit to already-updated Set 1 afterward
      await originalUpdateSetPrescription(exC.setIds[0], { targetLoad: 85 });
      resetAssistantExecutionLedgerForTest();
      const staleRetryC = await executeConfirmedBatch({
        executionToken: tokenC,
        items: [itemC],
        isRetryOfPartialFailure: true,
      });
      expect(staleRetryC.status).toBe('stale');
      const setsAfterStaleC = await workoutData.listSets(exC.exerciseId);
      expect(setsAfterStaleC[0].target_load).toBe(85);
      expect(setsAfterStaleC[1].target_load).toBe(65);
      expect(setsAfterStaleC[2].target_load).toBe(70);

      // D) Post-completion external edit refuses Safe Undo as skipped_modified
      const exD = await createExerciseWithThreeSets('Barbell Row');
      const itemD: ProposedActionItem = {
        itemId: 'mod_sets_d',
        kind: 'modify_workout_sets',
        title: 'Update Barbell Row sets',
        summary: 'Update 3 sets to 12 reps @ 80 kg',
        payload: { exerciseId: exD.exerciseId, reps: 12, load: 80, restSeconds: 120 },
      };
      itemD.expectedStateHash = await computeTargetStateHash(itemD);
      const okResD = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [itemD],
      });
      expect(okResD.status).toBe('completed');
      if (okResD.status !== 'completed') return;
      await originalUpdateSetPrescription(exD.setIds[2], { targetLoad: 99 });
      const refusedUndoD = await executeAssistantUndo(okResD.outcomes[0].undo!);
      expect(refusedUndoD).toMatchObject({ ok: false, status: 'skipped_modified' });
      expect((await workoutData.listSets(exD.exerciseId))[2].target_load).toBe(99);

      // E) Failure on Set 1 (0 sub-writes committed) leaves hasCommittedSubWrite false and enforces stale validation
      const exE = await createExerciseWithThreeSets('Lat Pulldown');
      const itemE: ProposedActionItem = {
        itemId: 'mod_sets_e',
        kind: 'modify_workout_sets',
        title: 'Update Lat Pulldown sets',
        summary: 'Update 3 sets to 12 reps @ 80 kg',
        payload: { exerciseId: exE.exerciseId, reps: 12, load: 80, restSeconds: 120 },
      };
      itemE.expectedStateHash = await computeTargetStateHash(itemE);
      transientSpy = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockRejectedValueOnce(new Error('Transient set 1 failure'));
      const tokenE = createExecutionToken();
      expect((await executeConfirmedBatch({ executionToken: tokenE, items: [itemE] })).status).toBe(
        'failed',
      );
      transientSpy.mockRestore();

      const ledgerE = await getDurableExecutionLedgerEntry(tokenE);
      expect(ledgerE?.itemProgress.mod_sets_e).toMatchObject({
        kind: 'modify_workout_sets',
        updatedSetIds: [],
        hasCommittedSubWrite: false,
      });

      await originalUpdateSetPrescription(exE.setIds[0], { targetLoad: 77 });
      resetAssistantExecutionLedgerForTest();
      const staleRetryE = await executeConfirmedBatch({
        executionToken: tokenE,
        items: [itemE],
        isRetryOfPartialFailure: true,
      });
      expect(staleRetryE.status).toBe('stale');
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('14. failed single-action preview card retries with original executionToken and resumes checkpointed sub-writes without duplicating entities', async () => {
    const db = await freshDatabase();
    const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
      await import('@/features/assistant/batchExecutor');
    const { applyActionPreviewExecutionResult } = await import('@/features/assistant/cardSchemas');
    const workoutData = await import('@/features/workout/workout.data');
    resetAssistantExecutionLedgerForTest();

    const token = createExecutionToken();
    const previewCard: ActionPreviewCard = {
      type: 'action_preview',
      id: 'preview_retry_1',
      executionToken: token,
      title: 'Create Push Routine',
      action: {
        itemId: 'single_routine_retry_1',
        kind: 'create_workout_routine',
        title: 'Create Push Routine',
        summary: 'Push Routine (2 exercises)',
        payload: {
          name: 'Retryable Push Day',
          exercises: [
            { name: 'Bench Press', sets: 2, reps: 8 },
            { name: 'Overhead Press', sets: 2, reps: 10 },
          ],
        },
      },
      state: 'pending',
    };

    // Fail on exercise #2 after routine + exercise #1 + its 2 sets have already committed
    const originalAddExercise = workoutData.addExercise;
    let addExerciseCall = 0;
    const addExerciseSpy = vi
      .spyOn(workoutData, 'addExercise')
      .mockImplementation(async (...args) => {
        addExerciseCall += 1;
        if (addExerciseCall === 2) {
          throw new Error('Transient SQLite write error on exercise 2');
        }
        return originalAddExercise(...args);
      });

    try {
      const firstRes = await executeConfirmedBatch({
        executionToken: previewCard.executionToken,
        items: [previewCard.action],
      });
      expect(firstRes.status).toBe('failed');
      const failedCard = applyActionPreviewExecutionResult(
        previewCard,
        previewCard.action,
        firstRes,
      );
      expect(failedCard.state).toBe('failed');
      expect(failedCard.executionToken).toBe(token);

      // Routine + exercise #1 already committed before failure
      const routinesAfterFail = await workoutData.listRoutines();
      expect(routinesAfterFail.filter((r) => r.name === 'Retryable Push Day')).toHaveLength(1);
      const routineId = routinesAfterFail[0].id;
      expect((await workoutData.listExercises(routineId)).map((e) => e.name)).toEqual([
        'Bench Press',
      ]);

      addExerciseSpy.mockRestore();
      resetAssistantExecutionLedgerForTest();

      // Simulate AssistantSurface retry callback on a failed ActionPreviewCard:
      // preserves original executionToken & action and passes isRetryOfPartialFailure: true
      const retryRes = await executeConfirmedBatch({
        executionToken: failedCard.executionToken,
        items: [failedCard.action],
        isRetryOfPartialFailure: failedCard.state === 'failed',
      });
      expect(retryRes.status).toBe('completed');

      const confirmedCard = applyActionPreviewExecutionResult(
        failedCard,
        failedCard.action,
        retryRes,
      );
      expect(confirmedCard.state).toBe('confirmed');

      // Zero duplicate routines, exercises, or sets
      const finalRoutines = await workoutData.listRoutines();
      expect(finalRoutines.filter((r) => r.name === 'Retryable Push Day')).toHaveLength(1);
      const finalExercises = await workoutData.listExercises(routineId);
      expect(finalExercises.map((e) => e.name)).toEqual(['Bench Press', 'Overhead Press']);
      expect(await workoutData.listSets(finalExercises[0].id)).toHaveLength(2);
      expect(await workoutData.listSets(finalExercises[1].id)).toHaveLength(2);
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('15. attaches each routine exercise list to its own exact inserted routine ID under concurrent confirmations', async () => {
    const db = await freshDatabase();
    const {
      createExecutionToken,
      executeConfirmedBatch,
      getDurableExecutionLedgerEntry,
      resetAssistantExecutionLedgerForTest,
    } = await import('@/features/assistant/batchExecutor');
    const workoutData = await import('@/features/workout/workout.data');
    resetAssistantExecutionLedgerForTest();

    const tokenA = createExecutionToken();
    const tokenB = createExecutionToken();

    const itemA: ProposedActionItem = {
      itemId: 'concurrent_routine_a',
      kind: 'create_workout_routine',
      title: 'Create Push Day',
      summary: 'Push Day (2 exercises)',
      payload: {
        name: 'Concurrent Push Day',
        refKey: 'push_ref',
        exercises: [
          { name: 'Barbell Bench Press', sets: 3, reps: 8 },
          { name: 'Overhead Press', sets: 3, reps: 10 },
        ],
      },
    };
    const itemB: ProposedActionItem = {
      itemId: 'concurrent_routine_b',
      kind: 'create_workout_routine',
      title: 'Create Pull Day',
      summary: 'Pull Day (2 exercises)',
      payload: {
        name: 'Concurrent Pull Day',
        refKey: 'pull_ref',
        exercises: [
          { name: 'Pull-up', sets: 3, reps: 8 },
          { name: 'Barbell Row', sets: 3, reps: 10 },
        ],
      },
    };

    try {
      const [resA, resB] = await Promise.all([
        executeConfirmedBatch({ executionToken: tokenA, items: [itemA] }),
        executeConfirmedBatch({ executionToken: tokenB, items: [itemB] }),
      ]);

      expect(resA.status).toBe('completed');
      expect(resB.status).toBe('completed');

      const routines = await workoutData.listRoutines();
      const pushRoutine = routines.find((r) => r.name === 'Concurrent Push Day');
      const pullRoutine = routines.find((r) => r.name === 'Concurrent Pull Day');
      expect(pushRoutine).toBeDefined();
      expect(pullRoutine).toBeDefined();
      expect(pushRoutine!.id).not.toBe(pullRoutine!.id);

      const pushExercises = await workoutData.listExercises(pushRoutine!.id);
      const pullExercises = await workoutData.listExercises(pullRoutine!.id);

      expect(pushExercises.map((e) => e.name)).toEqual(['Barbell Bench Press', 'Overhead Press']);
      expect(pullExercises.map((e) => e.name)).toEqual(['Pull-up', 'Barbell Row']);

      const ledgerA = await getDurableExecutionLedgerEntry(tokenA);
      const ledgerB = await getDurableExecutionLedgerEntry(tokenB);
      expect(ledgerA?.createdRefs.push_ref).toBe(pushRoutine!.id);
      expect(ledgerB?.createdRefs.pull_ref).toBe(pullRoutine!.id);
    } finally {
      await db.closeAsync();
    }
  });

  it('M5 audit fix: complete_todo requires confirmation when active linked actions exist and auto-executes otherwise', async () => {
    const db = await freshDatabase();
    try {
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addTodo } = await import('@/features/todos/todos.data');
      const { replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      const { executeConfirmedBatch } = await import('@/features/assistant/batchExecutor');
      const { dispatchAllowlistedTool } = await import('@/features/assistant/toolRegistry');
      const { toDateKey } = await import('@/lib/time');

      const todayKey = toDateKey();
      const habitId = await addHabit('Reading Habit', 1);
      const linkedTodoId = await addTodo({ title: 'Read linked chapter' });
      const plainTodoId = await addTodo({ title: 'Plain unlinked task' });

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: linkedTodoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: habitId,
              effect: {
                kind: 'progress',
                type: 'habit.increment',
                amount: 1,
                dateStrategy: 'source_date',
              },
            },
          },
        ],
      });

      // Linked todo MUST return action_preview instead of auto-completing.
      const linkedRes = await dispatchAllowlistedTool(
        'complete_todo',
        { todoId: linkedTodoId },
        {},
      );
      expect(linkedRes.cards).toHaveLength(1);
      expect(linkedRes.cards[0]?.type).toBe('action_preview');
      expect(
        (
          await db.getFirstAsync<{ completed: number }>(
            'SELECT completed FROM todos WHERE id = ?',
            [linkedTodoId],
          )
        )?.completed,
      ).toBe(0);
      expect(
        await db.getFirstAsync<{ count: number }>(
          'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
          [habitId, todayKey],
        ),
      ).toBeNull();

      // Confirming the preview completes the todo and fires the linked action once.
      const previewCard = linkedRes.cards[0];
      expect(previewCard?.type).toBe('action_preview');
      if (previewCard?.type === 'action_preview') {
        const confirmed = await executeConfirmedBatch({
          executionToken: previewCard.executionToken,
          items: [previewCard.action],
        });
        expect(confirmed.status).toBe('completed');
        expect(
          (
            await db.getFirstAsync<{ completed: number }>(
              'SELECT completed FROM todos WHERE id = ?',
              [linkedTodoId],
            )
          )?.completed,
        ).toBe(1);
        expect(
          (
            await db.getFirstAsync<{ count: number }>(
              'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
              [habitId, todayKey],
            )
          )?.count,
        ).toBe(1);
      }

      // Unlinked todo still auto-executes with success_undo.
      const plainRes = await dispatchAllowlistedTool('complete_todo', { todoId: plainTodoId }, {});
      expect(plainRes.cards).toHaveLength(1);
      expect(plainRes.cards[0]?.type).toBe('success_undo');
      expect(
        (
          await db.getFirstAsync<{ completed: number }>(
            'SELECT completed FROM todos WHERE id = ?',
            [plainTodoId],
          )
        )?.completed,
      ).toBe(1);
    } finally {
      await db.closeAsync();
    }
  });

  it('21. honors confirmed log_habit_progress delta up to 99, rejects > 99 before preview, and filters get_today_summary by active scheduled habits', async () => {
    const db = await freshDatabase();
    try {
      const {
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const { buildProposedActionItemsForToolCall, dispatchAllowlistedTool } =
        await import('@/features/assistant/toolRegistry');
      const { addHabit, archiveHabit, getHabitCountByDate, incrementHabit, pauseHabit } =
        await import('@/features/habits/habits.data');
      const { toDateKey } = await import('@/lib/time');
      resetAssistantExecutionLedgerForTest();

      const today = toDateKey();
      const todayJsDay = new Date(`${today}T12:00:00`).getDay();
      const todayIsoWeekday = (todayJsDay === 0 ? 7 : todayJsDay) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
      const offIsoWeekday = ((todayIsoWeekday % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;

      // Active habit with high target to test delta > 20 (up to 99)
      const pushupsId = await addHabit('Push-ups', 50, 'anytime');
      // Paused habit, archived habit, and off-schedule habit should all be excluded from get_today_summary
      const pausedId = await addHabit('Paused Reading', 1, 'anytime');
      await pauseHabit(pausedId, today);
      const archivedId = await addHabit('Archived Journaling', 1, 'anytime');
      await archiveHabit(archivedId, today);
      await addHabit('Off-Day Mobility', 1, 'anytime', undefined, undefined, [offIsoWeekday]);

      // A) Reject delta > 99 and delta < 1 before preview in both single & batch tool builders
      const overSingle = await dispatchAllowlistedTool(
        'log_habit_progress',
        { habitId: pushupsId, delta: 150 },
        {},
      );
      expect(overSingle.cards).toHaveLength(0);
      expect(JSON.parse(overSingle.toolResponseText).error).toContain('between 1 and 99');

      const overBatch = await buildProposedActionItemsForToolCall('log_habit_progress', {
        habitId: pushupsId,
        delta: 150,
      });
      expect(overBatch.kind).toBe('passthrough');
      if (overBatch.kind === 'passthrough') {
        expect(JSON.parse(overBatch.toolResponseText).error).toContain('between 1 and 99');
      }

      const overExec = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'over_delta_1',
            kind: 'log_habit_progress',
            title: 'Log +150 Push-ups',
            summary: 'Log +150 Push-ups',
            payload: { habitId: pushupsId, habitName: 'Push-ups', delta: 150, dateKey: today },
          },
        ],
      });
      expect(overExec.status).toBe('failed');
      expect(await getHabitCountByDate(pushupsId, today)).toBe(0);

      // B) Confirmed delta = 30 (> old cap of 20, <= 99) executes full +30 and undoes cleanly
      const exec30 = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'delta_30_1',
            kind: 'log_habit_progress',
            title: 'Log +30 Push-ups',
            summary: 'Log +30 Push-ups',
            payload: { habitId: pushupsId, habitName: 'Push-ups', delta: 30, dateKey: today },
          },
        ],
      });
      expect(exec30.status).toBe('completed');
      expect(await getHabitCountByDate(pushupsId, today)).toBe(30);
      if (exec30.status === 'completed') {
        expect(exec30.outcomes[0]?.detailedStatus).toBe('succeeded');
        expect(exec30.outcomes[0]?.undo).toBeDefined();
        const undoRes = await executeAssistantUndo(exec30.outcomes[0].undo!);
        expect(undoRes.ok).toBe(true);
        expect(await getHabitCountByDate(pushupsId, today)).toBe(0);
      }

      // C) get_today_summary counts only active scheduled habits (Push-ups), excluding paused/archived/off-day
      const summaryBefore = await dispatchAllowlistedTool('get_today_summary', {}, {});
      expect(summaryBefore.toolResponseText).toContain('"habitsCompleted":0');
      expect(summaryBefore.toolResponseText).toContain('"habitsTotal":1');
      const cardBefore = summaryBefore.cards[0];
      expect(cardBefore?.type).toBe('data_summary');
      if (cardBefore?.type === 'data_summary') {
        expect(cardBefore.metrics.find((m) => m.label === 'Habits')?.valueText).toBe('0/1');
      }

      // Add a second active habit scheduled today, complete it, and verify summary reflects 1/2
      const stretchId = await addHabit('Stretch Today', 1, 'anytime', undefined, undefined, [
        todayIsoWeekday,
      ]);
      await incrementHabit(stretchId, today);
      const summaryAfter = await dispatchAllowlistedTool('get_today_summary', {}, {});
      expect(summaryAfter.toolResponseText).toContain('"habitsCompleted":1');
      expect(summaryAfter.toolResponseText).toContain('"habitsTotal":2');
      const cardAfter = summaryAfter.cards[0];
      expect(cardAfter?.type).toBe('data_summary');
      if (cardAfter?.type === 'data_summary') {
        expect(cardAfter.metrics.find((m) => m.label === 'Habits')?.valueText).toBe('1/2');
      }
    } finally {
      await db.closeAsync();
    }
  });

  it('22. preserves existing linked-action rule IDs when adding a new link and counts >20 pending tasks in get_today_summary', async () => {
    const db = await freshDatabase();
    try {
      const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
        await import('@/features/assistant/batchExecutor');
      const { dispatchAllowlistedTool } = await import('@/features/assistant/toolRegistry');
      const { addHabit } = await import('@/features/habits/habits.data');
      const { addTodo } = await import('@/features/todos/todos.data');
      const { listLinkedActionRulesForSourceEntity, replaceLinkedActionRulesForSourceEntity } =
        await import('@/core/linked-actions/linkedActions.data');
      resetAssistantExecutionLedgerForTest();

      // A) Adding a linked action via assistant must preserve existing rule id/createdAt in place
      const sourceTodoId = await addTodo({
        title: 'Morning workout checklist',
        notes: '',
        dueDate: null,
        priority: 'normal',
      });
      const habitA = await addHabit('Hydrate', 1, 'anytime');
      const habitB = await addHabit('Stretch', 1, 'anytime');

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: sourceTodoId,
        rules: [
          {
            triggerType: 'todo.completed',
            target: {
              feature: 'habits',
              entityType: 'habit',
              entityId: habitA,
              effect: {
                kind: 'progress',
                type: 'habit.increment',
                amount: 1,
                dateStrategy: 'source_date',
              },
            },
            status: 'active',
          },
        ],
      });
      const beforeRules = await listLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: sourceTodoId,
      });
      expect(beforeRules).toHaveLength(1);
      const originalRuleId = beforeRules[0].id;
      const originalCreatedAt = beforeRules[0].createdAt;

      const addLinkRes = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'preserve_link_id_1',
            kind: 'create_linked_action',
            title: 'Link to Stretch',
            summary: 'Link to Stretch',
            payload: {
              sourceFeature: 'todos',
              sourceEntityType: 'todo',
              sourceEntityId: sourceTodoId,
              triggerType: 'todo.completed',
              targetFeature: 'habits',
              targetEntityId: habitB,
            },
          },
        ],
      });
      expect(addLinkRes.status).toBe('completed');

      const afterRules = await listLinkedActionRulesForSourceEntity({
        feature: 'todos',
        entityType: 'todo',
        entityId: sourceTodoId,
      });
      expect(afterRules).toHaveLength(2);
      const preserved = afterRules.find((r) => r.id === originalRuleId);
      expect(preserved).toBeDefined();
      expect(preserved?.createdAt).toBe(originalCreatedAt);
      const tombstoned = await db.getFirstAsync<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM linked_action_rules WHERE id = ? AND deleted_at IS NOT NULL',
        [originalRuleId],
      );
      expect(tombstoned?.cnt).toBe(0);

      // B) get_today_summary reports exact pending task count even when > 20 exist
      for (let i = 0; i < 24; i += 1) {
        await addTodo({
          title: `Extra task ${i + 1}`,
          notes: '',
          dueDate: null,
          priority: 'normal',
        });
      }
      // 1 sourceTodoId + 24 extra = 25 pending tasks
      const summary = await dispatchAllowlistedTool('get_today_summary', {}, {});
      expect(summary.toolResponseText).toContain('"pendingTasks":25');
      const card = summary.cards[0];
      expect(card?.type).toBe('data_summary');
      if (card?.type === 'data_summary') {
        expect(card.metrics.find((m) => m.label === 'Pending tasks')?.valueText).toBe('25');
      }
    } finally {
      await db.closeAsync();
    }
  });

  it('23. rolls back multi-set restore_workout_sets Undo atomically on mid-batch failure and allows retrying failed nutrition confirmation', async () => {
    const db = await freshDatabase();
    try {
      const {
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const { addExercise, addRoutine, addSet, listRoutines, listSets } =
        await import('@/features/workout/workout.data');
      resetAssistantExecutionLedgerForTest();

      // A) Multi-set Undo rolls back atomically if a later set fails validation
      await addRoutine('Atomic Undo Routine', '');
      const routineId = (await listRoutines())[0].id;
      const exerciseId = await addExercise({ routineId, name: 'Barbell Row', sortOrder: 1 });
      const set1Id = await addSet({
        exerciseId,
        activeSeconds: 45,
        restSeconds: 60,
        targetRepsMin: 8,
        targetRepsMax: 8,
        targetLoad: 60,
      });
      const set2Id = await addSet({
        exerciseId,
        activeSeconds: 45,
        restSeconds: 60,
        targetRepsMin: 8,
        targetRepsMax: 8,
        targetLoad: 60,
      });

      const modifyRes = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'atomic_undo_mod_1',
            kind: 'modify_workout_sets',
            title: 'Update Barbell Row to 12 reps',
            summary: 'Update Barbell Row to 12 reps',
            payload: { exerciseId, reps: 12 },
          },
        ],
      });
      expect(modifyRes.status).toBe('completed');
      if (modifyRes.status !== 'completed') return;
      const undo = modifyRes.outcomes[0]?.undo;
      expect(undo?.kind).toBe('restore_workout_sets');
      if (!undo || undo.kind !== 'restore_workout_sets') return;

      // Inject an invalid activeSeconds on the second set's before-snapshot so set #2 fails mid-transaction
      const failingUndo = {
        ...undo,
        beforeSets: undo.beforeSets.map((s, idx) => (idx === 1 ? { ...s, activeSeconds: -1 } : s)),
      };
      const failedUndoRes = await executeAssistantUndo(failingUndo);
      expect(failedUndoRes.ok).toBe(false);
      expect(failedUndoRes.status).toBe('failed');

      // Both sets MUST still be at 12 reps (set #1 was rolled back atomically, not left at [8, 12])
      const setsAfterFailedUndo = await listSets(exerciseId);
      expect(setsAfterFailedUndo.find((s) => s.id === set1Id)?.target_reps_min).toBe(12);
      expect(setsAfterFailedUndo.find((s) => s.id === set2Id)?.target_reps_min).toBe(12);

      // Retrying the valid Undo now succeeds cleanly because afterSets still matches!
      const retryUndoRes = await executeAssistantUndo(undo);
      expect(retryUndoRes.ok).toBe(true);
      const setsAfterRetryUndo = await listSets(exerciseId);
      expect(setsAfterRetryUndo.find((s) => s.id === set1Id)?.target_reps_min).toBe(8);
      expect(setsAfterRetryUndo.find((s) => s.id === set2Id)?.target_reps_min).toBe(8);

      // B) Failed nutrition confirmation can be retried with the same executionToken via isRetryOfPartialFailure
      const nutritionToken = createExecutionToken();
      const firstFail = await executeConfirmedBatch({
        executionToken: nutritionToken,
        items: [
          {
            itemId: 'nut_retry_1',
            kind: 'log_nutrition_entry',
            title: 'Log Oatmeal',
            summary: '1 bowl · 350 kcal',
            isEstimate: true,
            payload: { foodName: '', mealType: 'breakfast', calories: 350 },
          },
        ],
      });
      expect(firstFail.status).toBe('failed');

      // Simulating UI pressing Confirm & log again (or after reload): first call returns already_executed + priorStatus: 'failed'
      const dupCheck = await executeConfirmedBatch({
        executionToken: nutritionToken,
        items: [
          {
            itemId: 'nut_retry_1',
            kind: 'log_nutrition_entry',
            title: 'Log Oatmeal',
            summary: '1 bowl · 350 kcal',
            isEstimate: true,
            payload: { foodName: 'Oatmeal (1 bowl)', mealType: 'breakfast', calories: 350 },
          },
        ],
      });
      expect(dupCheck.status).toBe('already_executed');
      if (dupCheck.status === 'already_executed') {
        expect(dupCheck.priorStatus).toBe('failed');
      }

      const retried = await executeConfirmedBatch({
        executionToken: nutritionToken,
        items: [
          {
            itemId: 'nut_retry_1',
            kind: 'log_nutrition_entry',
            title: 'Log Oatmeal',
            summary: '1 bowl · 350 kcal',
            isEstimate: true,
            payload: { foodName: 'Oatmeal (1 bowl)', mealType: 'breakfast', calories: 350 },
          },
        ],
        isRetryOfPartialFailure: true,
      });
      expect(retried.status).toBe('completed');
      const entries = await db.getAllAsync<{ food_name: string }>(
        'SELECT food_name FROM calorie_entries WHERE deleted_at IS NULL AND food_name = ?',
        ['Oatmeal (1 bowl)'],
      );
      expect(entries).toHaveLength(1);

      // C) Multi-increment reverse_habit_increment Undo applies the full delta atomically in one transaction
      const { addHabit, getHabitCountByDate, incrementHabit } =
        await import('@/features/habits/habits.data');
      const { toDateKey } = await import('@/lib/time');
      const today = toDateKey();
      const waterId = await addHabit('Water Glasses', 10, 'anytime');
      await incrementHabit(waterId, today); // baseline count = 1
      const logPlus3 = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'atomic_habit_undo_1',
            kind: 'log_habit_progress',
            title: 'Log +3 Water Glasses',
            summary: 'Log +3 Water Glasses',
            payload: { habitId: waterId, habitName: 'Water Glasses', delta: 3, dateKey: today },
          },
        ],
      });
      expect(logPlus3.status).toBe('completed');
      expect(await getHabitCountByDate(waterId, today)).toBe(4);
      if (logPlus3.status === 'completed' && logPlus3.outcomes[0]?.undo) {
        const undoHabitRes = await executeAssistantUndo(logPlus3.outcomes[0].undo);
        expect(undoHabitRes.ok).toBe(true);
        expect(await getHabitCountByDate(waterId, today)).toBe(1);
      }
    } finally {
      await db.closeAsync();
    }
  });

  it('24. preserves post-write baseline hashes for remaining same-target batch items on retry while still rejecting external edits', async () => {
    const db = await freshDatabase();
    try {
      const {
        computeTargetStateHash,
        createExecutionToken,
        executeConfirmedBatch,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const { addTodo, updateTodo } = await import('@/features/todos/todos.data');
      resetAssistantExecutionLedgerForTest();

      // A) Item 1 renames task (succeeds), Item 2 edits same task with invalid payload (fails transiently),
      // then retry with fixed payload succeeds instead of falsely rejecting as stale.
      const todoId = await addTodo({
        title: 'Original Task',
        notes: 'v1',
        dueDate: null,
        priority: 'normal',
      });
      const item1: ProposedActionItem = {
        itemId: 'same_target_1',
        kind: 'edit_todo',
        title: 'Rename task',
        summary: 'Rename task',
        payload: { todoId, title: 'Renamed Task' },
      };
      const item2: ProposedActionItem = {
        itemId: 'same_target_2',
        kind: 'reschedule_todo',
        title: 'Reschedule task',
        summary: 'Reschedule task',
        payload: { todoId, dueDate: 'invalid-date' }, // fails on attempt 1
      };
      item1.expectedStateHash = await computeTargetStateHash(item1);
      item2.expectedStateHash = await computeTargetStateHash(item2);

      const token = createExecutionToken();
      const attempt1 = await executeConfirmedBatch({
        executionToken: token,
        items: [item1, item2],
      });
      expect(attempt1.status).toBe('partial_failure');

      // Fix item2 payload and retry -> MUST succeed (item1's own mutation is accounted for)
      item2.payload = { todoId, dueDate: '2026-12-20' };
      const retryOk = await executeConfirmedBatch({
        executionToken: token,
        items: [item1, item2],
        isRetryOfPartialFailure: true,
      });
      expect(retryOk.status).toBe('completed');
      const row = await db.getFirstAsync<{ title: string; due_date: string | null }>(
        'SELECT title, due_date FROM todos WHERE id = ?',
        [todoId],
      );
      expect(row).toEqual({ title: 'Renamed Task', due_date: '2026-12-20' });

      // B) External edit AFTER partial_failure MUST still be rejected as stale on retry
      const todo2Id = await addTodo({
        title: 'Task Two',
        notes: 'initial',
        dueDate: null,
        priority: 'normal',
      });
      const b1: ProposedActionItem = {
        itemId: 'ext_edit_1',
        kind: 'edit_todo',
        title: 'Rename task two',
        summary: 'Rename task two',
        payload: { todoId: todo2Id, title: 'Task Two Renamed' },
      };
      const b2: ProposedActionItem = {
        itemId: 'ext_edit_2',
        kind: 'reschedule_todo',
        title: 'Fail first then external edit',
        summary: 'Fail first',
        payload: { todoId: todo2Id, dueDate: 'invalid-date' },
      };
      b1.expectedStateHash = await computeTargetStateHash(b1);
      b2.expectedStateHash = await computeTargetStateHash(b2);

      const token2 = createExecutionToken();
      const attempt2 = await executeConfirmedBatch({
        executionToken: token2,
        items: [b1, b2],
      });
      expect(attempt2.status).toBe('partial_failure');

      // External user edit happens between partial_failure and retry
      await updateTodo(todo2Id, { notes: 'external user edit' });
      b2.payload = { todoId: todo2Id, dueDate: '2026-12-21' };
      const retryStale = await executeConfirmedBatch({
        executionToken: token2,
        items: [b1, b2],
        isRetryOfPartialFailure: true,
      });
      expect(retryStale.status).toBe('stale');

      // C) Batch creating a task with refKey followed by a dependent item targeting that refKey:
      // external edit to the created task between partial_failure and retry MUST be rejected as stale!
      const refCreate: ProposedActionItem = {
        itemId: 'ref_create_1',
        kind: 'create_todo',
        title: 'Create launch checklist',
        summary: 'Create launch checklist',
        payload: { title: 'Launch checklist', refKey: 'ref_launch_todo' },
      };
      const refFollowup: ProposedActionItem = {
        itemId: 'ref_followup_2',
        kind: 'reschedule_todo',
        title: 'Reschedule launch checklist',
        summary: 'Reschedule launch checklist',
        payload: { todoId: 'ref_launch_todo', dueDate: 'invalid-date' },
      };
      refFollowup.expectedStateHash = await computeTargetStateHash(refFollowup);

      const refToken = createExecutionToken();
      const refAttempt1 = await executeConfirmedBatch({
        executionToken: refToken,
        items: [refCreate, refFollowup],
      });
      expect(refAttempt1.status).toBe('partial_failure');

      const createdRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM todos WHERE title = ? AND deleted_at IS NULL',
        ['Launch checklist'],
      );
      expect(createdRow?.id).toBeTruthy();

      // External user edits the newly created task before retry
      await updateTodo(createdRow!.id, { title: 'User edited launch checklist' });
      refFollowup.payload = { todoId: 'ref_launch_todo', dueDate: '2026-12-22' };
      const refRetry = await executeConfirmedBatch({
        executionToken: refToken,
        items: [refCreate, refFollowup],
        isRetryOfPartialFailure: true,
      });
      expect(refRetry.status).toBe('stale');
      const untouchedRow = await db.getFirstAsync<{ title: string; due_date: string | null }>(
        'SELECT title, due_date FROM todos WHERE id = ?',
        [createdRow!.id],
      );
      expect(untouchedRow).toEqual({ title: 'User edited launch checklist', due_date: null });
    } finally {
      await db.closeAsync();
    }
  });

  it('25. preserves habit icon/color on edit_habit_schedule and retains unresolved recovery checkpoints across 65 completed executions', async () => {
    const db = await freshDatabase();
    try {
      const {
        ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES,
        createExecutionToken,
        executeConfirmedBatch,
        getDurableExecutionLedgerEntry,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const { addHabit, listHabits } = await import('@/features/habits/habits.data');
      const { listExercises, listRoutines } = await import('@/features/workout/workout.data');
      resetAssistantExecutionLedgerForTest();

      // A) edit_habit_schedule preserves custom icon & color
      const habitId = await addHabit('Deep Reading', 1, 'evening', 'menu-book', '#ff0000');
      const editRes = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'keep_appearance_1',
            kind: 'edit_habit_schedule',
            title: 'Update Deep Reading target',
            summary: 'Update Deep Reading target',
            payload: { habitId, targetPerDay: 3 },
          },
        ],
      });
      expect(editRes.status).toBe('completed');
      const updatedHabit = (await listHabits()).find((h) => h.id === habitId);
      expect(updatedHabit?.target_per_day).toBe(3);
      expect(updatedHabit?.icon).toBe('menu-book');
      expect(updatedHabit?.color).toBe('#ff0000');

      // B) Unresolved routine-creation checkpoint survives >64 subsequent completed actions
      const routineToken = createExecutionToken();
      const routineItem: ProposedActionItem = {
        itemId: 'retain_ckpt_routine',
        kind: 'create_workout_routine',
        title: 'Create Upper Body',
        summary: 'Create Upper Body',
        payload: {
          name: 'Upper Body Retained',
          exercises: [
            { name: 'Bench Press', sets: 2, reps: 8 },
            { name: 'X'.repeat(140), sets: 2, reps: 8 }, // fails on exercise #2 after routine created
          ],
        },
      };
      const firstFail = await executeConfirmedBatch({
        executionToken: routineToken,
        items: [routineItem],
      });
      expect(firstFail.status).toBe('failed');
      expect((await listRoutines()).filter((r) => r.name === 'Upper Body Retained')).toHaveLength(
        1,
      );

      // Run 65 completed executions (> 64 LRU limit)
      for (let i = 0; i < ASSISTANT_EXECUTION_LEDGER_MAX_ENTRIES + 1; i += 1) {
        const res = await executeConfirmedBatch({
          executionToken: createExecutionToken(),
          items: [
            {
              itemId: `fill_${i}`,
              kind: 'create_todo',
              title: `Filler task ${i}`,
              summary: `Filler task ${i}`,
              payload: { title: `Filler task ${i}` },
            },
          ],
        });
        expect(res.status).toBe('completed');
      }

      // Unresolved checkpoint MUST still be present in ledger
      expect(await getDurableExecutionLedgerEntry(routineToken)).not.toBeNull();

      // Fix exercise #2 and retry -> resumes existing routine instead of creating a duplicate!
      (routineItem.payload.exercises as { name: string; sets: number; reps: number }[])[1].name =
        'Pull-up';
      const resumed = await executeConfirmedBatch({
        executionToken: routineToken,
        items: [routineItem],
        isRetryOfPartialFailure: true,
      });
      expect(resumed.status).toBe('completed');
      const routines = (await listRoutines()).filter((r) => r.name === 'Upper Body Retained');
      expect(routines).toHaveLength(1);
      expect(await listExercises(routines[0].id)).toHaveLength(2);

      // C) Retrying a token whose checkpoint no longer exists returns stale instead of duplicating
      const expiredRetry = await executeConfirmedBatch({
        executionToken: 'aitok_expired_missing_checkpoint',
        items: [
          {
            itemId: 'expired_item_1',
            kind: 'create_todo',
            title: 'Should not duplicate',
            summary: 'Should not duplicate',
            payload: { title: 'Should not duplicate' },
          },
        ],
        isRetryOfPartialFailure: true,
      });
      expect(expiredRetry.status).toBe('stale');
    } finally {
      await db.closeAsync();
    }
  });

  it('26. resumes committed create_todo and log_nutrition_entry IDs when post-insert reads fail instead of inserting duplicates', async () => {
    const db = await freshDatabase();
    try {
      const {
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        getDurableExecutionLedgerEntry,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      resetAssistantExecutionLedgerForTest();

      const originalGetFirstAsync = db.getFirstAsync.bind(db);

      // A) create_todo: fail the first post-insert SELECT FROM todos WHERE id = ?
      let todoReadFailuresRemaining = 1;
      const getFirstSpy = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (
            todoReadFailuresRemaining > 0 &&
            sql.includes('FROM todos') &&
            sql.includes('WHERE id = ?')
          ) {
            todoReadFailuresRemaining -= 1;
            throw new Error('Simulated transient post-insert read failure for todo');
          }
          return originalGetFirstAsync<T>(sql, params);
        });

      const todoToken = createExecutionToken();
      const todoItem: ProposedActionItem = {
        itemId: 'post_read_todo_1',
        kind: 'create_todo',
        title: 'Create resilient task',
        summary: 'Create resilient task',
        payload: { title: 'Resilient task', refKey: 'resilient_ref' },
      };
      const todoFail = await executeConfirmedBatch({
        executionToken: todoToken,
        items: [todoItem],
      });
      expect(todoFail.status).toBe('failed');
      const todosAfterFail = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM todos WHERE title = ? AND deleted_at IS NULL',
        ['Resilient task'],
      );
      expect(todosAfterFail).toHaveLength(1);
      const todoLedger = await getDurableExecutionLedgerEntry(todoToken);
      expect(todoLedger?.itemProgress?.post_read_todo_1).toEqual({
        kind: 'create_todo',
        todoId: todosAfterFail[0].id,
        committedTitle: 'Resilient task',
        committedNotes: '',
        committedDueDate: null,
        committedPriority: 'normal',
        committedCompleted: 0,
      });

      const todoRetry = await executeConfirmedBatch({
        executionToken: todoToken,
        items: [todoItem],
        isRetryOfPartialFailure: true,
      });
      expect(todoRetry.status).toBe('completed');
      const todosAfterRetry = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM todos WHERE title = ? AND deleted_at IS NULL',
        ['Resilient task'],
      );
      expect(todosAfterRetry).toHaveLength(1);
      expect(todosAfterRetry[0].id).toBe(todosAfterFail[0].id);
      if (todoRetry.status === 'completed' && todoRetry.outcomes[0]?.undo) {
        const undoRes = await executeAssistantUndo(todoRetry.outcomes[0].undo);
        expect(undoRes.ok).toBe(true);
      }

      // B) log_nutrition_entry: fail the first post-insert SELECT FROM calorie_entries WHERE id = ?
      let calReadFailuresRemaining = 1;
      getFirstSpy.mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
        if (
          calReadFailuresRemaining > 0 &&
          sql.includes('FROM calorie_entries') &&
          sql.includes('WHERE id = ?')
        ) {
          calReadFailuresRemaining -= 1;
          throw new Error('Simulated transient post-insert read failure for calorie entry');
        }
        return originalGetFirstAsync<T>(sql, params);
      });

      const calToken = createExecutionToken();
      const calItem: ProposedActionItem = {
        itemId: 'post_read_cal_1',
        kind: 'log_nutrition_entry',
        title: 'Log Greek Yogurt',
        summary: 'Log Greek Yogurt',
        payload: { foodName: 'Resilient Greek Yogurt', mealType: 'snack', calories: 180 },
      };
      const calFail = await executeConfirmedBatch({
        executionToken: calToken,
        items: [calItem],
      });
      expect(calFail.status).toBe('failed');
      const calsAfterFail = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM calorie_entries WHERE food_name = ? AND deleted_at IS NULL',
        ['Resilient Greek Yogurt'],
      );
      expect(calsAfterFail).toHaveLength(1);
      const calLedger = await getDurableExecutionLedgerEntry(calToken);
      expect(calLedger?.itemProgress?.post_read_cal_1).toMatchObject({
        kind: 'log_nutrition_entry',
        entryId: calsAfterFail[0].id,
      });

      const calRetry = await executeConfirmedBatch({
        executionToken: calToken,
        items: [calItem],
        isRetryOfPartialFailure: true,
      });
      expect(calRetry.status).toBe('completed');
      const calsAfterRetry = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM calorie_entries WHERE food_name = ? AND deleted_at IS NULL',
        ['Resilient Greek Yogurt'],
      );
      expect(calsAfterRetry).toHaveLength(1);
      expect(calsAfterRetry[0].id).toBe(calsAfterFail[0].id);
      if (calRetry.status === 'completed' && calRetry.outcomes[0]?.undo) {
        const undoCal = await executeAssistantUndo(calRetry.outcomes[0].undo);
        expect(undoCal.ok).toBe(true);
      }
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('27. revalidates partial log_habit_progress checkpoint before resuming a retry and rejects external changes as stale', async () => {
    const db = await freshDatabase();
    try {
      const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
        await import('@/features/assistant/batchExecutor');
      const { addHabit, decrementHabit, getHabitCountByDate } =
        await import('@/features/habits/habits.data');
      const { toDateKey } = await import('@/lib/time');
      resetAssistantExecutionLedgerForTest();

      const today = toDateKey();
      const habitId = await addHabit('Squats', 10, 'anytime');

      // Fail right when the 2nd incrementHabit starts its transaction (after +1 is committed & checkpointed)
      const originalRunAsync = db.runAsync.bind(db);
      const originalWithTx = db.withTransactionAsync.bind(db);
      let failNextIncrementTx = false;
      const runSpy = vi
        .spyOn(db, 'runAsync')
        .mockImplementation(async (sql: string, params?: readonly unknown[]) => {
          const res = await originalRunAsync(sql, params);
          if (
            sql.includes('app_meta') &&
            Array.isArray(params) &&
            params.some((v) => typeof v === 'string' && v.includes('"appliedDelta":1'))
          ) {
            failNextIncrementTx = true;
          }
          return res;
        });
      const txSpy = vi.spyOn(db, 'withTransactionAsync').mockImplementation(async (fn) => {
        if (failNextIncrementTx) {
          failNextIncrementTx = false;
          throw new Error('Simulated transient failure on 2nd habit increment');
        }
        return originalWithTx(fn);
      });

      const token = createExecutionToken();
      const item: ProposedActionItem = {
        itemId: 'partial_habit_1',
        kind: 'log_habit_progress',
        title: 'Log +3 Squats',
        summary: 'Log +3 Squats',
        payload: { habitId, habitName: 'Squats', delta: 3, dateKey: today },
      };

      const attempt1 = await executeConfirmedBatch({
        executionToken: token,
        items: [item],
      });
      expect(attempt1.status).toBe('failed');
      expect(await getHabitCountByDate(habitId, today)).toBe(1);
      runSpy.mockRestore();
      txSpy.mockRestore();

      // User externally removes that +1 increment before retrying
      await decrementHabit(habitId, today);
      expect(await getHabitCountByDate(habitId, today)).toBe(0);

      // Retrying MUST reject as stale instead of recording only 2 while reporting +3
      const staleRetry = await executeConfirmedBatch({
        executionToken: token,
        items: [item],
        isRetryOfPartialFailure: true,
      });
      expect(staleRetry.status).toBe('stale');
      expect(await getHabitCountByDate(habitId, today)).toBe(0);
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('28. creates quantitative habits with unit in the 10th addHabit argument instead of goalId', async () => {
    const db = await freshDatabase();
    try {
      const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
        await import('@/features/assistant/batchExecutor');
      const { listHabits } = await import('@/features/habits/habits.data');
      resetAssistantExecutionLedgerForTest();

      const res = await executeConfirmedBatch({
        executionToken: createExecutionToken(),
        items: [
          {
            itemId: 'create_habit_unit_1',
            kind: 'create_habit',
            title: 'Create Read 30 pages',
            summary: 'Read 30 pages daily',
            payload: {
              name: 'Read',
              targetPerDay: 30,
              category: 'evening',
              unit: 'pages',
            },
          },
        ],
      });
      expect(res.status).toBe('completed');
      const created = (await listHabits()).find((h) => h.name === 'Read');
      expect(created).toBeDefined();
      expect(created?.target_per_day).toBe(30);
      expect(created?.unit).toBe('pages');
      expect(created?.goal_id).toBeNull();
    } finally {
      await db.closeAsync();
    }
  });

  it('29. reconciles edited nutrition quantity in place on retry after failed post-insert read and loads messages by ID across conversations', async () => {
    const db = await freshDatabase();
    try {
      const {
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const {
        appendConversationMessage,
        createConversation,
        getConversationMessageById,
        updateMessageCardsJson,
      } = await import('@/features/assistant/assistantHistory.data');
      resetAssistantExecutionLedgerForTest();

      // A) Fail first post-insert read for a 100 kcal nutrition entry, then retry with 200 kcal
      const originalGetFirstAsync = db.getFirstAsync.bind(db);
      let failOnce = true;
      const spy = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (failOnce && sql.includes('FROM calorie_entries') && sql.includes('WHERE id = ?')) {
            failOnce = false;
            throw new Error('Simulated post-insert read failure');
          }
          return originalGetFirstAsync<T>(sql, params);
        });

      const token = createExecutionToken();
      const firstAttempt = await executeConfirmedBatch({
        executionToken: token,
        items: [
          {
            itemId: 'nut_reconcile_1',
            kind: 'log_nutrition_entry',
            title: 'Log Banana',
            summary: '1 banana · 100 kcal',
            isEstimate: true,
            payload: {
              foodName: 'Banana (1 medium)',
              mealType: 'snack',
              calories: 100,
              protein: 0,
              carbs: 25,
              fats: 0,
              fiber: 0,
            },
          },
        ],
      });
      expect(firstAttempt.status).toBe('failed');
      spy.mockRestore();

      // User adjusts quantity to 2 bananas (200 kcal) and retries with the same executionToken
      const retryAttempt = await executeConfirmedBatch({
        executionToken: token,
        items: [
          {
            itemId: 'nut_reconcile_1',
            kind: 'log_nutrition_entry',
            title: 'Log Banana',
            summary: '2 bananas · 200 kcal',
            isEstimate: true,
            payload: {
              foodName: 'Banana (2 medium)',
              mealType: 'snack',
              calories: 200,
              protein: 0,
              carbs: 50,
              fats: 0,
              fiber: 0,
            },
          },
        ],
        isRetryOfPartialFailure: true,
      });
      expect(retryAttempt.status).toBe('completed');
      const rows = await db.getAllAsync<{ id: string; food_name: string; calories: number }>(
        'SELECT id, food_name, calories FROM calorie_entries WHERE deleted_at IS NULL',
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]?.food_name).toBe('Banana (2 medium)');
      expect(rows[0]?.calories).toBe(200);
      if (retryAttempt.status === 'completed' && retryAttempt.outcomes[0]?.undo) {
        const undoRes = await executeAssistantUndo(retryAttempt.outcomes[0].undo);
        expect(undoRes.ok).toBe(true);
      }

      // B) getConversationMessageById loads and persists card updates independently of active conversation
      const convA = await createConversation('Conv A');
      await createConversation('Conv B');
      const msgA = await appendConversationMessage({
        conversationId: convA.id,
        role: 'assistant',
        content: 'Preview',
        cardsJson: JSON.stringify([
          { type: 'success_undo', id: 'c1', title: 'Done', summary: 'v1' },
        ]),
      });
      expect(msgA).not.toBeNull();
      const loaded = await getConversationMessageById(msgA!.id);
      expect(loaded?.conversation_id).toBe(convA.id);
      await updateMessageCardsJson(
        msgA!.id,
        JSON.stringify([
          { type: 'success_undo', id: 'c1', title: 'Done', summary: 'v2', undone: true },
        ]),
      );
      const reloaded = await getConversationMessageById(msgA!.id);
      expect(reloaded?.cards_json).toContain('"undone":true');
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('30. serializes concurrent same-message card updates and rejects externally modified nutrition rows as stale on retry', async () => {
    const db = await freshDatabase();
    try {
      const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
        await import('@/features/assistant/batchExecutor');
      const {
        appendConversationMessage,
        createConversation,
        getConversationMessageById,
        updateCardInConversationMessage,
      } = await import('@/features/assistant/assistantHistory.data');
      const { parseValidatedCardsJson } = await import('@/features/assistant/cardSchemas');
      const { updateCalorieEntry } = await import('@/features/calories/calories.data');
      resetAssistantExecutionLedgerForTest();

      // A) Concurrent card updates on the same message must preserve BOTH updates
      const conv = await createConversation('Concurrent Cards');
      const msg = await appendConversationMessage({
        conversationId: conv.id,
        role: 'assistant',
        content: 'Two undo cards',
        cardsJson: JSON.stringify([
          { type: 'success_undo', id: 'card_1', title: 'One', summary: 'One' },
          { type: 'success_undo', id: 'card_2', title: 'Two', summary: 'Two' },
        ]),
      });
      expect(msg).not.toBeNull();
      await Promise.all([
        updateCardInConversationMessage(msg!.id, 'card_1', (c) =>
          c.type === 'success_undo' ? { ...c, undone: true, summary: 'Undone 1' } : c,
        ),
        updateCardInConversationMessage(msg!.id, 'card_2', (c) =>
          c.type === 'success_undo' ? { ...c, undone: true, summary: 'Undone 2' } : c,
        ),
      ]);
      const finalMsg = await getConversationMessageById(msg!.id);
      const finalCards = parseValidatedCardsJson(finalMsg?.cards_json);
      expect(finalCards).toHaveLength(2);
      expect(finalCards.every((c) => c.type === 'success_undo' && c.undone === true)).toBe(true);

      // B) External edit in Calories after failed post-insert read rejects assistant retry as stale
      const originalGetFirstAsync = db.getFirstAsync.bind(db);
      let failOnce = true;
      const spy = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (failOnce && sql.includes('FROM calorie_entries') && sql.includes('WHERE id = ?')) {
            failOnce = false;
            throw new Error('Simulated post-insert read failure');
          }
          return originalGetFirstAsync<T>(sql, params);
        });

      const token = createExecutionToken();
      const attempt1 = await executeConfirmedBatch({
        executionToken: token,
        items: [
          {
            itemId: 'nut_ext_edit_1',
            kind: 'log_nutrition_entry',
            title: 'Log Apple',
            summary: '1 apple · 95 kcal',
            isEstimate: true,
            payload: {
              foodName: 'Apple (1 medium)',
              mealType: 'snack',
              calories: 95,
              protein: 0,
              carbs: 25,
              fats: 0,
              fiber: 4,
            },
          },
        ],
      });
      expect(attempt1.status).toBe('failed');
      spy.mockRestore();

      const inserted = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM calorie_entries WHERE deleted_at IS NULL',
      );
      expect(inserted?.id).toBeTruthy();

      // User manually corrects the meal in Nutrition before retrying the assistant card
      await updateCalorieEntry(inserted!.id, {
        foodName: 'User Corrected Green Apple',
        protein: 1,
        carbs: 20,
        fats: 0,
        fiber: 4,
        mealType: 'breakfast',
      });

      const retryRes = await executeConfirmedBatch({
        executionToken: token,
        items: [
          {
            itemId: 'nut_ext_edit_1',
            kind: 'log_nutrition_entry',
            title: 'Log Apple',
            summary: '2 apples · 190 kcal',
            isEstimate: true,
            payload: {
              foodName: 'Apple (2 medium)',
              mealType: 'snack',
              calories: 190,
              protein: 0,
              carbs: 50,
              fats: 0,
              fiber: 8,
            },
          },
        ],
        isRetryOfPartialFailure: true,
      });
      expect(retryRes.status).toBe('stale');

      // User's manual correction MUST remain intact!
      const preserved = await db.getFirstAsync<{ food_name: string; meal_type: string }>(
        'SELECT food_name, meal_type FROM calorie_entries WHERE id = ?',
        [inserted!.id],
      );
      expect(preserved).toEqual({
        food_name: 'User Corrected Green Apple',
        meal_type: 'breakfast',
      });
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('31. rejects externally modified partial create_workout_routine on retry and refreshes nutrition checkpoint after reconciliation write', async () => {
    const db = await freshDatabase();
    try {
      const { createExecutionToken, executeConfirmedBatch, resetAssistantExecutionLedgerForTest } =
        await import('@/features/assistant/batchExecutor');
      const { deleteExercise, listExercises, listRoutines } =
        await import('@/features/workout/workout.data');
      resetAssistantExecutionLedgerForTest();

      // A) Partial create_workout_routine fails on exercise #2, user deletes exercise #1 -> retry MUST return stale
      const routineToken = createExecutionToken();
      const routineItem: ProposedActionItem = {
        itemId: 'partial_create_routine_stale_1',
        kind: 'create_workout_routine',
        title: 'Create Push Day',
        summary: 'Create Push Day',
        payload: {
          name: 'Push Day Guarded',
          exercises: [
            { name: 'Bench Press', sets: 2, reps: 8 },
            { name: 'X'.repeat(140), sets: 2, reps: 8 }, // fails on exercise #2
          ],
        },
      };
      const firstFail = await executeConfirmedBatch({
        executionToken: routineToken,
        items: [routineItem],
      });
      expect(firstFail.status).toBe('failed');
      const routine = (await listRoutines()).find((r) => r.name === 'Push Day Guarded');
      expect(routine).toBeDefined();
      const initialExercises = await listExercises(routine!.id);
      expect(initialExercises).toHaveLength(1);

      // External user deletes exercise #1 before retry
      await deleteExercise(initialExercises[0].id);

      (routineItem.payload.exercises as { name: string; sets: number; reps: number }[])[1].name =
        'Overhead Press';
      const staleRoutineRetry = await executeConfirmedBatch({
        executionToken: routineToken,
        items: [routineItem],
        isRetryOfPartialFailure: true,
      });
      expect(staleRoutineRetry.status).toBe('stale');

      // B) Nutrition reconciliation refreshes checkpoint before post-update read so a subsequent retry succeeds
      const originalGetFirstAsync = db.getFirstAsync.bind(db);
      let calorieReads = 0;
      const spy = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (sql.includes('FROM calorie_entries') && sql.includes('WHERE id = ?')) {
            calorieReads += 1;
            // Read #1: post-insert read (attempt 1 -> fail)
            // Read #2: stale-check on attempt 2 (pass)
            // Read #3: pre-reconcile read on attempt 2 (pass)
            // Read #4: post-reconcile read on attempt 2 (fail transiently!)
            if (calorieReads === 1 || calorieReads === 4) {
              throw new Error(`Simulated transient read failure #${calorieReads}`);
            }
          }
          return originalGetFirstAsync<T>(sql, params);
        });

      const nutToken = createExecutionToken();
      const nutAttempt1 = await executeConfirmedBatch({
        executionToken: nutToken,
        items: [
          {
            itemId: 'nut_reconcile_ckpt_1',
            kind: 'log_nutrition_entry',
            title: 'Log Rice',
            summary: '1 cup · 200 kcal',
            isEstimate: true,
            payload: {
              foodName: 'Rice (1 cup)',
              mealType: 'lunch',
              calories: 200,
              protein: 0,
              carbs: 50,
              fats: 0,
              fiber: 0,
            },
          },
        ],
      });
      expect(nutAttempt1.status).toBe('failed');

      // Attempt 2: user changes to 2 cups (400 kcal) -> update commits & refreshes checkpoint -> post-update read fails
      const updatedItem: ProposedActionItem = {
        itemId: 'nut_reconcile_ckpt_1',
        kind: 'log_nutrition_entry',
        title: 'Log Rice',
        summary: '2 cups · 400 kcal',
        isEstimate: true,
        payload: {
          foodName: 'Rice (2 cups)',
          mealType: 'lunch',
          calories: 400,
          protein: 0,
          carbs: 100,
          fats: 0,
          fiber: 0,
        },
      };
      const nutAttempt2 = await executeConfirmedBatch({
        executionToken: nutToken,
        items: [updatedItem],
        isRetryOfPartialFailure: true,
      });
      expect(nutAttempt2.status).toBe('failed');
      spy.mockRestore();

      // Attempt 3: MUST succeed (checkpoint matches 400 kcal, NOT falsely stale!)
      const nutAttempt3 = await executeConfirmedBatch({
        executionToken: nutToken,
        items: [updatedItem],
        isRetryOfPartialFailure: true,
      });
      expect(nutAttempt3.status).toBe('completed');
      const riceRows = await db.getAllAsync<{ food_name: string; calories: number }>(
        'SELECT food_name, calories FROM calorie_entries WHERE deleted_at IS NULL',
      );
      expect(riceRows).toEqual([{ food_name: 'Rice (2 cups)', calories: 400 }]);
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('32. checkpoints modify_workout_sets before post-write read so retry resumes cleanly instead of failing stale, and keeps remainingBaselineHashes intact across partial batches', async () => {
    const db = await freshDatabase();
    try {
      const {
        computeTargetStateHash,
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        getDurableExecutionLedgerEntry,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const workoutData = await import('@/features/workout/workout.data');
      resetAssistantExecutionLedgerForTest();

      await workoutData.addRoutine('Bench Day', '');
      const routineId = (await workoutData.listRoutines())[0].id;
      const exerciseId = await workoutData.addExercise({
        routineId,
        name: 'Barbell Bench Press',
        sortOrder: 0,
      });
      const set1Id = await workoutData.addSet({
        exerciseId,
        activeSeconds: 45,
        restSeconds: 60,
        targetRepsMin: 8,
        targetRepsMax: 8,
      });
      const set2Id = await workoutData.addSet({
        exerciseId,
        activeSeconds: 45,
        restSeconds: 60,
        targetRepsMin: 8,
        targetRepsMax: 8,
      });

      const item: ProposedActionItem = {
        itemId: 'mod_sets_read_fail_1',
        kind: 'modify_workout_sets',
        title: 'Update Barbell Bench Press sets',
        summary: '12 reps',
        payload: { exerciseId, reps: 12 },
      };
      item.expectedStateHash = await computeTargetStateHash(item);

      // Fail readRoutineExerciseSetRow right after set 1 commits (exact Codex P2 reproduction)
      const originalGetFirstAsync = db.getFirstAsync.bind(db);
      let failFirstSetRead = true;
      const spy = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (
            failFirstSetRead &&
            sql.includes('FROM routine_exercise_sets') &&
            sql.includes('WHERE id = ?')
          ) {
            failFirstSetRead = false;
            throw new Error('Simulated post-write readRoutineExerciseSetRow failure');
          }
          return originalGetFirstAsync<T>(sql, params);
        });

      const tokenA = createExecutionToken();
      const attempt1 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [item],
      });
      expect(attempt1.status).toBe('failed');
      spy.mockRestore();

      const afterAttempt1Sets = await workoutData.listSets(exerciseId);
      expect(afterAttempt1Sets.map((s) => s.target_reps_min)).toEqual([12, 8]);
      const ledgerA = await getDurableExecutionLedgerEntry(tokenA);
      const progA = ledgerA?.itemProgress[item.itemId];
      expect(progA?.kind).toBe('modify_workout_sets');
      if (progA?.kind === 'modify_workout_sets') {
        expect(progA.updatedSetIds).toEqual([set1Id]);
        expect(progA.hasCommittedSubWrite).toBe(true);
      }

      // Retry MUST pass staleness revalidation, finish set 2, and produce working Undo
      const attempt2 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [item],
        isRetryOfPartialFailure: true,
      });
      expect(attempt2.status).toBe('completed');
      expect((await workoutData.listSets(exerciseId)).map((s) => s.target_reps_min)).toEqual([
        12, 12,
      ]);
      if (attempt2.status === 'completed' && attempt2.outcomes[0]?.undo) {
        const undoRes = await executeAssistantUndo(attempt2.outcomes[0].undo);
        expect(undoRes.ok).toBe(true);
      }
      expect((await workoutData.listSets(exerciseId)).map((s) => s.target_reps_min)).toEqual([
        8, 8,
      ]);

      // B) External edit to set 1 after a post-write read failure MUST still reject as stale
      const itemB: ProposedActionItem = {
        ...item,
        itemId: 'mod_sets_read_fail_stale',
        expectedStateHash: await computeTargetStateHash(item),
      };
      let failSetReadB = true;
      const spyB = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (
            failSetReadB &&
            sql.includes('FROM routine_exercise_sets') &&
            sql.includes('WHERE id = ?')
          ) {
            failSetReadB = false;
            throw new Error('Simulated post-write set read failure B');
          }
          return originalGetFirstAsync<T>(sql, params);
        });
      const tokenB = createExecutionToken();
      const attemptB1 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [itemB],
      });
      expect(attemptB1.status).toBe('failed');
      spyB.mockRestore();

      // User externally edits set 1 to 15 reps before retry
      await workoutData.updateSetPrescription(set1Id, { targetRepsMin: 15, targetRepsMax: 15 });
      const attemptB2 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [itemB],
        isRetryOfPartialFailure: true,
      });
      expect(attemptB2.status).toBe('stale');
      expect((await workoutData.listSets(exerciseId)).map((s) => s.target_reps_min)).toEqual([
        15, 8,
      ]);

      // C) Multi-item batch: Item 2 succeeding MUST NOT overwrite Item 1's pre-item baseline hash
      await workoutData.updateSetPrescription(set1Id, { targetRepsMin: 8, targetRepsMax: 8 });
      const itemC1: ProposedActionItem = {
        itemId: 'mod_sets_batch_c1',
        kind: 'modify_workout_sets',
        title: 'Update sets in batch',
        summary: '10 reps',
        payload: { exerciseId, reps: 10 },
      };
      itemC1.expectedStateHash = await computeTargetStateHash(itemC1);
      const itemC2: ProposedActionItem = {
        itemId: 'todo_batch_c2',
        kind: 'create_todo',
        title: 'Create follow-up task',
        summary: 'Pack gym bag',
        payload: { title: 'Pack gym bag' },
      };
      const origUpdateSet = workoutData.updateSetPrescription;
      let updateCalls = 0;
      const spyC = vi
        .spyOn(workoutData, 'updateSetPrescription')
        .mockImplementation(async (id, updates) => {
          updateCalls += 1;
          if (updateCalls === 2) {
            throw new Error('Simulated failure on set 2 in mixed batch');
          }
          return origUpdateSet(id, updates);
        });
      const tokenC = createExecutionToken();
      const batchAttempt1 = await executeConfirmedBatch({
        executionToken: tokenC,
        items: [itemC1, itemC2],
      });
      expect(batchAttempt1.status).toBe('partial_failure');
      spyC.mockRestore();

      const batchAttempt2 = await executeConfirmedBatch({
        executionToken: tokenC,
        items: [itemC1, itemC2],
        isRetryOfPartialFailure: true,
      });
      expect(batchAttempt2.status).toBe('completed');
      expect((await workoutData.listSets(exerciseId)).map((s) => s.target_reps_min)).toEqual([
        10, 10,
      ]);
      expect(set2Id).toBeTruthy();
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('33. checkpoints complete_todo, edit_todo, and create_todo committed fields before post-write reads and detects external edits on retry', async () => {
    const db = await freshDatabase();
    try {
      const {
        computeTargetStateHash,
        createExecutionToken,
        executeAssistantUndo,
        executeConfirmedBatch,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const { addTodo, listTodos, updateTodo } = await import('@/features/todos/todos.data');
      resetAssistantExecutionLedgerForTest();

      const originalGetFirstAsync = db.getFirstAsync.bind(db);

      // A) complete_todo commits then post-write readTodoRow fails -> retry succeeds and preserves uncomplete_todo Undo
      const todo1Id = await addTodo({
        title: 'File expense report',
        notes: '',
        dueDate: null,
        priority: 'normal',
      });
      const completeItem: ProposedActionItem = {
        itemId: 'complete_todo_ckpt_1',
        kind: 'complete_todo',
        title: 'Complete File expense report',
        summary: 'File expense report',
        payload: { todoId: todo1Id, title: 'File expense report' },
      };
      completeItem.expectedStateHash = await computeTargetStateHash(completeItem);

      let todoReadsA = 0;
      const spyA = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (sql.includes('FROM todos') && sql.includes('WHERE id = ?')) {
            todoReadsA += 1;
            // Read #1: staleness hash, Read #2: pre-complete read, Read #3: completeTodo internal, Read #4: post-complete readTodoRow
            if (todoReadsA === 4) {
              throw new Error('Simulated post-complete readTodoRow failure');
            }
          }
          return originalGetFirstAsync<T>(sql, params);
        });
      const tokenA = createExecutionToken();
      const compAttempt1 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [completeItem],
      });
      expect(compAttempt1.status).toBe('failed');
      spyA.mockRestore();

      const compAttempt2 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [completeItem],
        isRetryOfPartialFailure: true,
      });
      expect(compAttempt2.status).toBe('completed');
      expect((await listTodos()).find((t) => t.id === todo1Id)?.completed).toBe(1);
      if (compAttempt2.status === 'completed') {
        expect(compAttempt2.outcomes[0]?.undo?.kind).toBe('uncomplete_todo');
        if (compAttempt2.outcomes[0]?.undo) {
          const undoRes = await executeAssistantUndo(compAttempt2.outcomes[0].undo);
          expect(undoRes.ok).toBe(true);
        }
      }
      expect((await listTodos()).find((t) => t.id === todo1Id)?.completed).toBe(0);

      // B) edit_todo commits then post-write readTodoRow fails -> retry succeeds without false stale
      const editItem: ProposedActionItem = {
        itemId: 'edit_todo_ckpt_1',
        kind: 'edit_todo',
        title: 'Rename expense report',
        summary: 'Rename task',
        payload: { todoId: todo1Id, title: 'File Q4 expense report', priority: 'urgent' },
      };
      editItem.expectedStateHash = await computeTargetStateHash(editItem);

      let todoReadsB = 0;
      const spyB = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (sql.includes('FROM todos') && sql.includes('WHERE id = ?')) {
            todoReadsB += 1;
            // Read #1: staleness hash, Read #2: pre-update read, Read #3: post-update readTodoRow
            if (todoReadsB === 3) {
              throw new Error('Simulated post-edit readTodoRow failure');
            }
          }
          return originalGetFirstAsync<T>(sql, params);
        });
      const tokenB = createExecutionToken();
      const editAttempt1 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [editItem],
      });
      expect(editAttempt1.status).toBe('failed');
      spyB.mockRestore();

      const editAttempt2 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [editItem],
        isRetryOfPartialFailure: true,
      });
      expect(editAttempt2.status).toBe('completed');
      const editedRow = (await listTodos()).find((t) => t.id === todo1Id);
      expect(editedRow?.title).toBe('File Q4 expense report');
      expect(editedRow?.priority).toBe('urgent');

      // C) create_todo commits then post-insert readTodoRow fails; external user edit before retry MUST reject as stale
      let failCreateRead = true;
      const spyC = vi
        .spyOn(db, 'getFirstAsync')
        .mockImplementation(async <T>(sql: string, params?: readonly unknown[]) => {
          if (failCreateRead && sql.includes('FROM todos') && sql.includes('WHERE id = ?')) {
            failCreateRead = false;
            throw new Error('Simulated post-insert readTodoRow failure');
          }
          return originalGetFirstAsync<T>(sql, params);
        });
      const tokenC = createExecutionToken();
      const createItem: ProposedActionItem = {
        itemId: 'create_todo_ext_edit_1',
        kind: 'create_todo',
        title: 'Create Draft task',
        summary: 'Draft task',
        payload: { title: 'Draft task' },
      };
      const createAttempt1 = await executeConfirmedBatch({
        executionToken: tokenC,
        items: [createItem],
      });
      expect(createAttempt1.status).toBe('failed');
      spyC.mockRestore();

      const createdRow = (await listTodos()).find((t) => t.title === 'Draft task');
      expect(createdRow).toBeDefined();
      await updateTodo(createdRow!.id, { title: 'User edited draft task' });

      const createAttempt2 = await executeConfirmedBatch({
        executionToken: tokenC,
        items: [createItem],
        isRetryOfPartialFailure: true,
      });
      expect(createAttempt2.status).toBe('stale');
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });

  it('34. preserves original baselines for unrelated remaining targets when an earlier batch item succeeds, rejecting external edits made during execution as stale', async () => {
    const db = await freshDatabase();
    try {
      const {
        computeTargetStateHash,
        createExecutionToken,
        executeConfirmedBatch,
        getDurableExecutionLedgerEntry,
        resetAssistantExecutionLedgerForTest,
      } = await import('@/features/assistant/batchExecutor');
      const todosData = await import('@/features/todos/todos.data');
      resetAssistantExecutionLedgerForTest();

      // A) Exact Codex P2 reproduction: start_focus_session followed by edit_todo.
      // User edits the task title while start_focus_session is awaiting; unrelated target
      // MUST NOT be rebased, so both direct execution and any retry reject as stale and
      // preserve the user's corrected title.
      const todoId = await todosData.addTodo({
        title: 'Draft quarterly report',
        notes: '',
        dueDate: null,
        priority: 'normal',
      });
      const focusItem: ProposedActionItem = {
        itemId: 'focus_start_1',
        kind: 'start_focus_session',
        title: 'Start 25-minute focus session',
        summary: '25 min focus',
        payload: { durationMinutes: 25 },
      };
      const renameItem: ProposedActionItem = {
        itemId: 'rename_todo_1',
        kind: 'edit_todo',
        title: 'Rename task',
        summary: 'Rename to Assistant title',
        payload: { todoId, title: 'Assistant stale title' },
      };
      renameItem.expectedStateHash = await computeTargetStateHash(renameItem);

      const tokenA = createExecutionToken();
      const run1 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [focusItem, renameItem],
        context: {
          startFocusSession: async () => {
            // Simulate user editing the unrelated todo while Focus timer starts up
            await todosData.updateTodo(todoId, { title: 'User corrected title' });
            return { outcome: 'started', message: 'Focus started' };
          },
        },
      });
      expect(run1.status).toBe('stale');
      const ledgerA = await getDurableExecutionLedgerEntry(tokenA);
      expect(ledgerA?.completedItemIds).toEqual(['focus_start_1']);
      expect(ledgerA?.remainingBaselineHashes?.rename_todo_1).toBeUndefined();
      expect((await todosData.listTodos()).find((t) => t.id === todoId)?.title).toBe(
        'User corrected title',
      );

      // Retrying the same token MUST also reject as stale and NEVER overwrite the user edit
      const retry1 = await executeConfirmedBatch({
        executionToken: tokenA,
        items: [focusItem, renameItem],
        isRetryOfPartialFailure: true,
        context: {
          startFocusSession: async () => ({ outcome: 'started', message: 'Focus started' }),
        },
      });
      expect(retry1.status).toBe('stale');
      expect((await todosData.listTodos()).find((t) => t.id === todoId)?.title).toBe(
        'User corrected title',
      );

      // B) Related targets (Item 1 mutates todoId, Item 2 completes the SAME todoId) still rebase cleanly on retry
      const todoBId = await todosData.addTodo({
        title: 'Review PR',
        notes: '',
        dueDate: null,
        priority: 'normal',
      });
      const editSameItem: ProposedActionItem = {
        itemId: 'edit_same_1',
        kind: 'edit_todo',
        title: 'Edit Review PR',
        summary: 'Rename Review PR',
        payload: { todoId: todoBId, title: 'Review PR #334' },
      };
      editSameItem.expectedStateHash = await computeTargetStateHash(editSameItem);
      const completeSameItem: ProposedActionItem = {
        itemId: 'complete_same_2',
        kind: 'complete_todo',
        title: 'Complete Review PR #334',
        summary: 'Complete task',
        payload: { todoId: todoBId, title: 'Review PR #334' },
      };
      completeSameItem.expectedStateHash = await computeTargetStateHash(completeSameItem);

      const origCompleteTodo = todosData.completeTodo;
      let failCompleteOnce = true;
      const spyComplete = vi
        .spyOn(todosData, 'completeTodo')
        .mockImplementation(async (id: string) => {
          if (failCompleteOnce) {
            failCompleteOnce = false;
            throw new Error('Simulated transient failure on completeTodo');
          }
          return origCompleteTodo(id);
        });

      const tokenB = createExecutionToken();
      const batchB1 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [editSameItem, completeSameItem],
      });
      expect(batchB1.status).toBe('partial_failure');
      spyComplete.mockRestore();

      const ledgerB = await getDurableExecutionLedgerEntry(tokenB);
      expect(ledgerB?.remainingBaselineHashes?.complete_same_2).toBeDefined();

      const batchB2 = await executeConfirmedBatch({
        executionToken: tokenB,
        items: [editSameItem, completeSameItem],
        isRetryOfPartialFailure: true,
      });
      expect(batchB2.status).toBe('completed');
      const finalB = (await todosData.listTodos()).find((t) => t.id === todoBId);
      expect(finalB?.title).toBe('Review PR #334');
      expect(finalB?.completed).toBe(1);
    } finally {
      vi.restoreAllMocks();
      await db.closeAsync();
    }
  });
});
