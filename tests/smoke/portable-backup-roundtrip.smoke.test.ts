import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDatabase, initializeDatabase } from '@/core/db/client';
import { BACKUP_SNAPSHOT_ENTITIES } from '@/core/backup/backup.types';
import { exportPortableBackup } from '@/core/portable/portableExport';
import { confirmPortableImport, preparePortableImport } from '@/core/portable/portableImport';
import { addTodo, listTodos } from '@/features/todos/todos.data';
import {
  addHabit,
  getHabitCountByDate,
  incrementHabit,
  listHabits,
} from '@/features/habits/habits.data';
import {
  addCalorieEntry,
  getCalorieGoal,
  listCalorieEntries,
  setCalorieGoal,
} from '@/features/calories/calories.data';
import { toDateKey } from '@/lib/time';
import { syncEngine } from '@/core/sync/sync.engine';

declare global {
  var __superhabitsTestHarness:
    | {
        resetAsyncStorage(): void;
      }
    | undefined;
}

describe('Tier 2 Smoke: Portable Backup v3 export -> empty-device guard -> atomic SQLite restore', () => {
  it('exports coherent JSON, blocks populated-device import, and restores atomically onto an empty device', async () => {
    await initializeDatabase();
    const db = await getDatabase();
    const today = toDateKey();

    // 1. Seed cross-entity state + recoverable settings.
    const todoId = await addTodo({ title: 'Pack passport', dueDate: today, priority: 'urgent' });
    const habitId = await addHabit('Morning walk', 1);
    await incrementHabit(habitId, today);
    const calId = await addCalorieEntry({
      foodName: 'Salmon Rice',
      calories: 560,
      protein: 42,
      carbs: 55,
      fats: 18,
      fiber: 3,
      mealType: 'dinner',
      consumedOn: today,
    });
    await setCalorieGoal({ calories: 2300, protein: 175, carbs: 240, fats: 70 });

    // 2. Export Portable Backup v3.
    const exported = await exportPortableBackup();
    assert.equal(exported.ok, true);
    if (!exported.ok) return;
    assert.match(exported.fileName, /^superhabits-backup-.*\.json$/);
    assert.ok(exported.byteLength > 0);

    // 3. Attempting to import onto a POPULATED device must be rejected with zero mutation.
    const blockedPrep = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    assert.equal(blockedPrep.status, 'rejected');
    if (blockedPrep.status === 'rejected') {
      assert.match(blockedPrep.message, /empty device/i);
    }

    // 4. Simulate a clean empty device (all user tables + outbox + settings cleared, schema v29 intact).
    const outboxBeforeWipe = await db.getAllAsync<{
      entity: string;
      id: string;
      updated_at: string;
      operation: 'create' | 'update' | 'delete';
    }>('SELECT entity, id, updated_at, operation FROM sync_outbox');
    syncEngine.forgetDurablyDeleted(
      outboxBeforeWipe.map((row) => ({
        entity: row.entity,
        id: row.id,
        updatedAt: row.updated_at,
        operation: row.operation,
      })),
    );
    for (const entity of BACKUP_SNAPSHOT_ENTITIES) {
      await db.runAsync(`DELETE FROM ${entity}`);
    }
    await db.runAsync('DELETE FROM sync_outbox');
    await db.runAsync('DELETE FROM ai_conversations');
    await db.runAsync('DELETE FROM ai_messages');
    await db.runAsync(
      "DELETE FROM app_meta WHERE key NOT IN ('db_schema_version', 'date_key_format', 'date_key_cutover')",
    );
    globalThis.__superhabitsTestHarness?.resetAsyncStorage();

    // 5. Prepare & confirm atomic import onto the empty device.
    const ready = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    assert.equal(ready.status, 'ready');
    if (ready.status !== 'ready') return;
    assert.equal(ready.preview.counts.todos, 1);
    assert.equal(ready.preview.counts.habits, 1);
    assert.equal(ready.preview.counts.habit_completions, 1);
    assert.equal(ready.preview.counts.calorie_entries, 1);

    const confirmed = await confirmPortableImport({ file: ready.file });
    assert.equal(confirmed.status, 'restored');

    // 6. Verify restored row parity & recoverable settings.
    const restoredTodos = await listTodos();
    assert.equal(restoredTodos.length, 1);
    assert.equal(restoredTodos[0].id, todoId);
    assert.equal(restoredTodos[0].title, 'Pack passport');

    const restoredHabits = await listHabits();
    assert.equal(restoredHabits.length, 1);
    assert.equal(restoredHabits[0].id, habitId);
    assert.equal(await getHabitCountByDate(habitId, today), 1);

    const restoredCalories = await listCalorieEntries(today);
    assert.equal(restoredCalories.length, 1);
    assert.equal(restoredCalories[0].id, calId);

    const restoredGoal = await getCalorieGoal();
    assert.deepEqual(restoredGoal, { calories: 2300, protein: 175, carbs: 240, fats: 70 });

    // 7. A second confirm activation must be blocked now that the device is populated.
    const secondConfirm = await confirmPortableImport({ file: ready.file });
    assert.equal(secondConfirm.status, 'blocked');
  });
});
