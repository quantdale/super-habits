import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateBackupGraph, validateBackupSnapshotRow } from '@/core/backup/backupValidators';
import {
  canonicalizeSettingsPayload,
  normalizeRecoverableSettings,
} from '@/core/backup/backupSettings';
import {
  assertNoAiCredentialsInSerializedPayload,
  buildPortableBackupFile,
  validatePortableBackupFile,
} from '@/core/portable/portableFormat';
import { parseCommandDraft } from '@/features/command/command.domain';

const NOW_ISO = '2026-04-10T10:00:00.000Z';

function sampleHabitRow() {
  return {
    id: 'habit_1700000000000_abcd1234',
    name: 'Drink water',
    target_per_day: 2,
    reminder_time: null,
    category: 'morning',
    icon: 'water-drop',
    color: '#0ea5e9',
    rule_history: JSON.stringify([
      { effective_from_date: '2026-04-01', weekdays: [1, 2, 3, 4, 5, 6, 7], target_per_day: 2 },
    ]),
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    deleted_at: null,
    project_id: null,
    goal_id: null,
    status: 'active',
    lifecycle_history: null,
    unit: 'cups',
  };
}

function sampleTodoRow() {
  return {
    id: 'todo_1700000000000_efgh5678',
    title: 'Prepare backup verification',
    notes: null,
    completed: 0,
    due_date: '2026-04-10',
    priority: 'normal',
    sort_order: 0,
    recurrence: null,
    recurrence_id: null,
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    deleted_at: null,
    project_id: null,
    goal_id: null,
    completed_at: null,
    recurrence_date_key: null,
    recurrence_touched: 0,
    recurrence_spawned_by_id: null,
  };
}

describe('core/backup/backupValidators row & dependency graph safety', () => {
  it('accepts valid entity rows and rejects malformed IDs, dates, enums, and rule histories', () => {
    assert.equal(validateBackupSnapshotRow('habits', sampleHabitRow()).ok, true);
    assert.equal(validateBackupSnapshotRow('todos', sampleTodoRow()).ok, true);

    assert.equal(
      validateBackupSnapshotRow('todos', { ...sampleTodoRow(), id: 'INVALID-ID!' }).ok,
      false,
    );
    assert.equal(
      validateBackupSnapshotRow('todos', { ...sampleTodoRow(), priority: 'critical' }).ok,
      false,
    );
    assert.equal(
      validateBackupSnapshotRow('habits', { ...sampleHabitRow(), rule_history: '{not-an-array}' })
        .ok,
      false,
    );
    assert.equal(
      validateBackupSnapshotRow('habit_completions', {
        id: 'hcmp_1700000000000_aaaa1111',
        habit_id: sampleHabitRow().id,
        date_key: '2026-02-30',
        count: 1,
        created_at: NOW_ISO,
        updated_at: NOW_ISO,
      }).ok,
      false,
    );
  });

  it('detects orphan foreign references and duplicate keys across the entity graph', () => {
    const errors = validateBackupGraph({
      habits: [sampleHabitRow()],
      habit_completions: [
        {
          id: 'hcmp_1700000000000_aaaa1111',
          habit_id: 'habit_1700000000000_missing1',
          date_key: '2026-04-10',
          count: 1,
          created_at: NOW_ISO,
          updated_at: NOW_ISO,
        },
      ],
      todos: [sampleTodoRow(), sampleTodoRow()],
    });
    assert.ok(errors.some((e) => e.includes('habit_completions')));
    assert.ok(errors.some((e) => e.includes('duplicate id')));
  });
});

describe('core/portable/portableFormat round-trip, tamper detection, and credential guard', () => {
  it('builds and validates a complete Portable v3 file and rejects tampered payloads or future versions', () => {
    const file = buildPortableBackupFile({
      exportedAt: NOW_ISO,
      appVersion: '1.0.0',
      platform: 'web',
      ownerFingerprint: null,
      rowsByEntity: {
        habits: [sampleHabitRow()],
        todos: [sampleTodoRow()],
      },
      settings: normalizeRecoverableSettings({
        calorieGoal: { calories: 2100, protein: 160, carbs: 210, fats: 65 },
        theme: { mode: 'dark', slots: { dark: 'midnight-blue' } },
      }),
    });

    const valid = validatePortableBackupFile(file);
    assert.equal(valid.ok, true);

    // Mutate one row field without updating checksums -> rejected.
    const tamperedRow = JSON.parse(JSON.stringify(file)) as typeof file;
    (tamperedRow.entities.todos as Record<string, unknown>[])[0].title = 'Tampered';
    const tamperedResult = validatePortableBackupFile(tamperedRow);
    assert.equal(tamperedResult.ok, false);

    // Mutate envelope exportedAt -> payloadChecksum mismatch caught.
    const tamperedMeta = JSON.parse(JSON.stringify(file)) as typeof file;
    tamperedMeta.exportedAt = '2026-04-11T10:00:00.000Z';
    assert.equal(validatePortableBackupFile(tamperedMeta).ok, false);

    // Future format version -> rejected with upgrade guidance.
    const futureFile = { ...file, formatVersion: file.formatVersion + 1 };
    const futureResult = validatePortableBackupFile(futureFile);
    assert.equal(futureResult.ok, false);
    if (!futureResult.ok) {
      assert.match(futureResult.errors[0], /newer app/i);
    }

    // Settings canonicalization is deterministic across key orderings.
    const s1 = canonicalizeSettingsPayload(
      normalizeRecoverableSettings({
        calorieGoal: { calories: 2000, protein: 150, carbs: 200, fats: 65 },
      }),
    );
    const s2 = canonicalizeSettingsPayload(
      normalizeRecoverableSettings({
        calorieGoal: { fats: 65, carbs: 200, protein: 150, calories: 2000 },
      }),
    );
    assert.equal(s1, s2);
  });

  it('fails closed when serialized portable JSON contains API keys or credential markers', () => {
    assert.equal(assertNoAiCredentialsInSerializedPayload('{"todos":[]}').ok, true);
    assert.equal(
      assertNoAiCredentialsInSerializedPayload('{"note":"sk-proj_1234567890abcdefghij"}').ok,
      false,
    );
    assert.equal(
      assertNoAiCredentialsInSerializedPayload('{"note":"Authorization: Bearer secret-token"}').ok,
      false,
    );
    assert.equal(
      assertNoAiCredentialsInSerializedPayload('{"note":"my-custom-secret-999"}', [
        'my-custom-secret-999',
      ]).ok,
      false,
    );
  });
});

describe('features/command/command.domain parser guardrails', () => {
  const fixedNow = new Date(2026, 3, 10, 9, 0, 0);
  const cmd = (rawText: string) =>
    parseCommandDraft({
      rawText,
      now: fixedNow,
      locale: 'en-US',
      timeZone: 'UTC',
      todayDateKey: '2026-04-10',
      tomorrowDateKey: '2026-04-11',
    });

  it('preserves possessives like "today\'s paper" while parsing explicit dates and rejecting unsupported verbs', () => {
    const possessive = cmd("add todo buy today's paper");
    assert.equal(possessive.outcome, 'draft');
    if (possessive.outcome === 'draft' && possessive.draft.kind === 'create_todo') {
      assert.match(possessive.draft.fields.title ?? '', /today's paper/i);
      assert.equal(possessive.draft.fields.dueDate, null);
    }

    const withDate = cmd('remind me to pay rent tomorrow');
    assert.equal(withDate.outcome, 'draft');
    if (withDate.outcome === 'draft' && withDate.draft.kind === 'create_todo') {
      assert.equal(withDate.draft.fields.dueDate, '2026-04-11');
    }

    assert.equal(cmd('delete todo pay rent').outcome, 'unsupported');
    assert.equal(cmd('add todo and habit meditate').outcome, 'unsupported');
    assert.equal(cmd('add todo call mom at 5pm').outcome, 'unsupported');
  });
});
